import { Router } from "express";
import { pgQuery } from "@workspace/db";
import { db } from "@workspace/db";
import { kycDocumentsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { authMiddleware, type AuthRequest } from "../middlewares/authMiddleware";
import { z } from "zod";
import { isSafeWebhookTarget } from "../lib/secureWebhookTarget";
import { createAdminNotification } from "../lib/notify";
import { KYC_UPLOAD_MIME_TYPES, validateKycUpload, type ValidatedKycUpload } from "../lib/kycUpload";
import { projectCustomerKycProfile } from "../lib/customerKycProfile";
import { shouldPreserveApprovedKybStatus } from "../lib/kycReview";
import {
  buildKycR2ObjectKey,
  deleteKycR2Reference,
  fromKycR2StorageReference,
  putKycR2Object,
  R2StorageConfigurationError,
  toKycR2StorageReference,
  type KycStoredDocumentType,
} from "../lib/kycR2Storage";

const router = Router();

const KYC_DOC_TYPES = ["ID_FRONT", "ID_BACK", "SELFIE"] as const;
const KYB_DOC_TYPES = [
  "KYB_STATUTS",
  "KYB_RCCM",
  "KYB_NIU",
  "KYB_PLAN_LOC",
  "KYB_CONTRACT",
  "KYB_DECLARATION",
  "KYB_CREATION_CERTIFICATE",
] as const;
const ALL_DOC_TYPES = [...KYC_DOC_TYPES, ...KYB_DOC_TYPES] as const;
type DocType = typeof ALL_DOC_TYPES[number];

function uploadBytes(dataUrl: string): Buffer {
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
}

async function cleanUploadedReferences(references: string[], req: AuthRequest, message: string) {
  const results = await Promise.allSettled(references.map(deleteKycR2Reference));
  const failedReferences = results.flatMap((result, index) =>
    result.status === "rejected" ? [references[index]] : [],
  );
  if (failedReferences.length > 0) {
    req.log.error({ failedCount: failedReferences.length, objectReferences: failedReferences }, message);
  }
}

async function removeReplacedReferences(references: string[], req: AuthRequest) {
  const results = await Promise.allSettled(references.map(deleteKycR2Reference));
  const failedReferences = results.flatMap((result, index) =>
    result.status === "rejected" ? [references[index]] : [],
  );
  if (failedReferences.length > 0) {
    req.log.error(
      { failedCount: failedReferences.length, objectReferences: failedReferences },
      "Could not remove replaced KYC objects from R2",
    );
  }
}

async function persistKycDocument(
  req: AuthRequest,
  docType: DocType,
  file: ValidatedKycUpload,
): Promise<{ replacedRejectedDocument: boolean }> {
  let uploadedReference: string | null = null;
  let replacedReference: string | null = null;
  let documentPersisted = false;
  try {
    const objectKey = buildKycR2ObjectKey(docType, file.mimeType);
    await putKycR2Object(objectKey, uploadBytes(file.dataUrl), file.mimeType);
    uploadedReference = toKycR2StorageReference(objectKey);

    const existing = await db.select({
      id: kycDocumentsTable.id,
      status: kycDocumentsTable.status,
      fileData: kycDocumentsTable.fileData,
    })
      .from(kycDocumentsTable)
      .where(and(eq(kycDocumentsTable.userId, req.userId!), eq(kycDocumentsTable.type, docType)))
      .limit(1);

    const replacedRejectedDocument = existing[0]?.status === "REJECTED";
    if (fromKycR2StorageReference(existing[0]?.fileData)) {
      replacedReference = existing[0]!.fileData!;
    }

    await db.transaction(async (tx) => {
      if (existing.length > 0) {
        await tx.update(kycDocumentsTable)
          .set({
            fileName: file.fileName,
            fileData: uploadedReference,
            status: "PENDING",
            notes: null,
            updatedAt: new Date(),
          })
          .where(eq(kycDocumentsTable.id, existing[0].id));
      } else {
        await tx.insert(kycDocumentsTable)
          .values({
            userId: req.userId!,
            type: docType,
            fileName: file.fileName,
            fileData: uploadedReference,
            status: "PENDING",
          });
      }
    });
    documentPersisted = true;
    if (replacedReference) await removeReplacedReferences([replacedReference], req);
    return { replacedRejectedDocument };
  } catch (error) {
    if (!documentPersisted && uploadedReference) {
      await cleanUploadedReferences([uploadedReference], req, "Could not clean up uncommitted KYC R2 upload");
    }
    throw error;
  }
}

// GET /kyc — return profile + docs
router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const profileRes = await pgQuery(
      `SELECT * FROM kyc_profiles WHERE user_id = $1 LIMIT 1`,
      [req.userId]
    );
    const raw = profileRes.rows[0] ?? null;
    const profile = raw ? projectCustomerKycProfile(raw) : null;

    const docs = await db
      .select({
        id: kycDocumentsTable.id,
        type: kycDocumentsTable.type,
        status: kycDocumentsTable.status,
        fileName: kycDocumentsTable.fileName,
        notes: kycDocumentsTable.notes,
        createdAt: kycDocumentsTable.createdAt,
        updatedAt: kycDocumentsTable.updatedAt,
      })
      .from(kycDocumentsTable)
      .where(eq(kycDocumentsTable.userId, req.userId!));

    res.json({ profile, documents: docs });
  } catch (err) {
    req.log.error({ err }, "Get KYC error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de la récupération KYC" });
  }
});

// POST /kyc/identity — save KYC step 1 (identity info + ID scans)
router.post("/identity", authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    fullName:    z.string().min(2).max(255),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    docType:     z.enum(["CNI", "PASSEPORT", "PERMIS", "SEJOUR"]),
    docNumber:   z.string().min(1).max(100),
    frontFile:   z.object({ name: z.string(), data: z.string() }).optional(),
    backFile:    z.object({ name: z.string(), data: z.string() }).optional(),
    selfieFile:  z.object({ name: z.string(), data: z.string() }).optional(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Données invalides", issues: parse.error.issues });
    return;
  }

  const { fullName, dateOfBirth, docType, docNumber, frontFile, backFile, selfieFile } = parse.data;
  const identityAllowedTypes = [
    KYC_UPLOAD_MIME_TYPES.jpeg,
    KYC_UPLOAD_MIME_TYPES.png,
    KYC_UPLOAD_MIME_TYPES.webp,
    KYC_UPLOAD_MIME_TYPES.pdf,
  ] as const;
  const selfieAllowedTypes = [
    KYC_UPLOAD_MIME_TYPES.jpeg,
    KYC_UPLOAD_MIME_TYPES.png,
    KYC_UPLOAD_MIME_TYPES.webp,
  ] as const;
  const validatedFiles = [
    ["ID_FRONT", frontFile, identityAllowedTypes],
    ["ID_BACK", backFile, identityAllowedTypes],
    ["SELFIE", selfieFile, selfieAllowedTypes],
  ] as const;
  const safeFiles = [];
  for (const [docTypeKey, file, allowedTypes] of validatedFiles) {
    if (!file) continue;
    const validated = validateKycUpload(file.name, file.data, allowedTypes, 10 * 1024 * 1024);
    if (!validated) {
      res.status(400).json({
        error: "ValidationError",
        message: "Fichier KYC refusé : utilisez un PDF, JPEG, PNG ou WebP valide, dans la limite de 10 Mo.",
      });
      return;
    }
    safeFiles.push([docTypeKey, validated] as const);
  }

  const uploadedReferences: string[] = [];
  const replacedReferences: string[] = [];
  let documentsPersisted = false;
  try {
    const existingIdentityDocuments = await db.select({
      type: kycDocumentsTable.type,
      status: kycDocumentsTable.status,
    })
      .from(kycDocumentsTable)
      .where(eq(kycDocumentsTable.userId, req.userId!));
    const availableDocuments = new Map(existingIdentityDocuments.map((document) => [document.type, document.status]));
    for (const [docTypeKey] of safeFiles) availableDocuments.set(docTypeKey, "PENDING");
    const missingIdentityDocuments = KYC_DOC_TYPES.filter((docTypeKey) => {
      const status = availableDocuments.get(docTypeKey);
      return !status || status === "REJECTED";
    });
    if (missingIdentityDocuments.length > 0) {
      res.status(400).json({
        error: "ValidationError",
        message: "Envoyez le recto, le verso et le selfie avant de soumettre le dossier.",
        missingDocuments: missingIdentityDocuments,
      });
      return;
    }

    const uploadedFiles: Array<{
      type: KycStoredDocumentType;
      file: (typeof safeFiles)[number][1];
      reference: string;
    }> = [];

    for (const [docTypeKey, file] of safeFiles) {
      const objectKey = buildKycR2ObjectKey(docTypeKey, file.mimeType);
      await putKycR2Object(objectKey, uploadBytes(file.dataUrl), file.mimeType);
      const reference = toKycR2StorageReference(objectKey);
      uploadedReferences.push(reference);
      uploadedFiles.push({ type: docTypeKey, file, reference });
    }

    const previousProfile = await pgQuery<{ kyc_status: string | null }>(
      `SELECT kyc_status FROM kyc_profiles WHERE user_id = $1 LIMIT 1`,
      [req.userId],
    );
    const isNewKycRequest = previousProfile.rows[0]?.kyc_status !== "PENDING";
    let replacedRejectedDocument = false;

    await pgQuery(`
      INSERT INTO kyc_profiles (user_id, full_name, date_of_birth, doc_type, doc_number, kyc_status, updated_at)
      VALUES ($1, $2, $3, $4, $5, 'PENDING', NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        date_of_birth = EXCLUDED.date_of_birth,
        doc_type = EXCLUDED.doc_type,
        doc_number = EXCLUDED.doc_number,
        kyc_status = 'PENDING',
        updated_at = NOW()
    `, [req.userId, fullName, dateOfBirth, docType, docNumber]);

    await db.transaction(async (tx) => {
      for (const uploaded of uploadedFiles) {
        const existing = await tx.select({
          id: kycDocumentsTable.id,
          status: kycDocumentsTable.status,
          fileData: kycDocumentsTable.fileData,
        })
          .from(kycDocumentsTable)
          .where(and(
            eq(kycDocumentsTable.userId, req.userId!),
            eq(kycDocumentsTable.type, uploaded.type),
          ))
          .limit(1);

        if (existing.length > 0) {
          if (existing[0].status === "REJECTED") replacedRejectedDocument = true;
          const previousReference = fromKycR2StorageReference(existing[0].fileData);
          if (previousReference) replacedReferences.push(existing[0].fileData!);
          await tx.update(kycDocumentsTable)
            .set({
              fileName: uploaded.file.fileName,
              fileData: uploaded.reference,
              status: "PENDING",
              notes: null,
              updatedAt: new Date(),
            })
            .where(eq(kycDocumentsTable.id, existing[0].id));
        } else {
          await tx.insert(kycDocumentsTable)
            .values({
              userId: req.userId!,
              type: uploaded.type,
              fileName: uploaded.file.fileName,
              fileData: uploaded.reference,
              status: "PENDING",
            });
        }
      }
    });
    documentsPersisted = true;
    await removeReplacedReferences(replacedReferences, req);

    if (replacedRejectedDocument) {
      await createAdminNotification(
        "KYC",
        "Pièce d’identité renvoyée",
        `Le compte #${req.userId} a renvoyé une pièce d’identité à vérifier.`,
      );
    } else if (isNewKycRequest) {
      await createAdminNotification(
        "KYC",
        "Nouvelle demande KYC",
        `Le compte #${req.userId} a soumis ses informations d'identité.`,
      );
    }

    req.log.info({ userId: req.userId }, "KYC identity submitted");
    res.json({ success: true, message: "Informations d'identité enregistrées" });
  } catch (err) {
    if (!documentsPersisted) {
      await cleanUploadedReferences(uploadedReferences, req, "Could not clean up uncommitted KYC R2 uploads");
    }
    req.log.error({ err }, "KYC identity error");
    if (err instanceof R2StorageConfigurationError) {
      res.status(503).json({
        error: "StorageUnavailable",
        message: "Le stockage sécurisé des documents n’est pas configuré.",
      });
      return;
    }
    res.status(500).json({ error: "InternalError", message: "Erreur lors de l'enregistrement" });
  }
});

// POST /kyc/identity/document — save one identity file to private storage immediately
router.post("/identity/document", authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    docType: z.enum(KYC_DOC_TYPES),
    name: z.string().min(1).max(255),
    data: z.string().min(1),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Document invalide", issues: parse.error.issues });
    return;
  }

  const { docType, name, data } = parse.data;
  const identityAllowedTypes = [
    KYC_UPLOAD_MIME_TYPES.jpeg,
    KYC_UPLOAD_MIME_TYPES.png,
    KYC_UPLOAD_MIME_TYPES.webp,
    KYC_UPLOAD_MIME_TYPES.pdf,
  ] as const;
  const selfieAllowedTypes = [
    KYC_UPLOAD_MIME_TYPES.jpeg,
    KYC_UPLOAD_MIME_TYPES.png,
    KYC_UPLOAD_MIME_TYPES.webp,
  ] as const;
  const allowedTypes = docType === "SELFIE" ? selfieAllowedTypes : identityAllowedTypes;
  const validatedFile = validateKycUpload(name, data, allowedTypes, 10 * 1024 * 1024);
  if (!validatedFile) {
    res.status(400).json({
      error: "ValidationError",
      message: "Fichier KYC refusé : utilisez un PDF, JPEG, PNG ou WebP valide, dans la limite de 10 Mo.",
    });
    return;
  }

  try {
    const { replacedRejectedDocument } = await persistKycDocument(req, docType, validatedFile);
    const previousProfile = await pgQuery<{ kyc_status: string | null }>(
      `SELECT kyc_status FROM kyc_profiles WHERE user_id = $1 LIMIT 1`,
      [req.userId],
    );
    if (previousProfile.rows.length > 0) {
      await pgQuery(
        `UPDATE kyc_profiles SET kyc_status = 'PENDING', updated_at = NOW() WHERE user_id = $1`,
        [req.userId],
      );
    }
    if (replacedRejectedDocument) {
      await createAdminNotification(
        "KYC",
        "Pièce d’identité renvoyée",
        `Le compte #${req.userId} a renvoyé une pièce d’identité à vérifier.`,
      );
    }
    res.json({ success: true, type: docType });
  } catch (err) {
    req.log.error({ err, docType }, "KYC identity document upload error");
    if (err instanceof R2StorageConfigurationError) {
      res.status(503).json({
        error: "StorageUnavailable",
        message: "Le stockage sécurisé des documents n’est pas configuré.",
      });
      return;
    }
    res.status(500).json({ error: "InternalError", message: "Erreur lors de l’enregistrement du document." });
  }
});

// POST /kyc/kyb/document — upload one company document at a time (up to 50 MiB)
router.post("/kyb/document", authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    docType: z.enum(KYB_DOC_TYPES),
    name: z.string().min(1).max(255),
    data: z.string().min(1),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Document invalide", issues: parse.error.issues });
    return;
  }

  const { docType, name, data } = parse.data;
  const allowedTypes = Object.values(KYC_UPLOAD_MIME_TYPES);
  const validatedFile = validateKycUpload(name, data, allowedTypes, 50 * 1024 * 1024);
  if (!validatedFile) {
    res.status(400).json({
      error: "ValidationError",
      message: "Fichier refusé : format documentaire non pris en charge, contenu invalide ou taille supérieure à 50 Mo.",
    });
    return;
  }

  try {
    const currentProfile = docType === "KYB_CREATION_CERTIFICATE"
      ? await pgQuery<{ kyb_status: string | null }>(
          `SELECT kyb_status FROM kyc_profiles WHERE user_id = $1 LIMIT 1`,
          [req.userId],
        )
      : null;
    const preserveApprovedKybStatus = shouldPreserveApprovedKybStatus(
      docType,
      currentProfile?.rows[0]?.kyb_status,
    );
    const { replacedRejectedDocument } = await persistKycDocument(req, docType, validatedFile);

    if (preserveApprovedKybStatus) {
      await pgQuery(
        `UPDATE kyc_profiles SET updated_at = NOW() WHERE user_id = $1`,
        [req.userId],
      );
    } else {
      await pgQuery(
        `UPDATE kyc_profiles SET kyb_status = 'PENDING', updated_at = NOW() WHERE user_id = $1`,
        [req.userId],
      );
    }

    if (docType === "KYB_CREATION_CERTIFICATE") {
      await createAdminNotification(
        "KYC",
        "Attestation de création d’entreprise reçue",
        `Le compte #${req.userId} a transmis une attestation de création d’entreprise à examiner.`,
      );
    } else if (replacedRejectedDocument) {
      await createAdminNotification(
        "KYC",
        "Document d’entreprise renvoyé",
        `Le compte #${req.userId} a renvoyé un document d’entreprise à vérifier.`,
      );
    }

    res.json({ success: true, type: docType });
  } catch (err) {
    req.log.error({ err, docType }, "KYB document upload error");
    if (err instanceof R2StorageConfigurationError) {
      res.status(503).json({
        error: "StorageUnavailable",
        message: "Le stockage sécurisé des documents n’est pas configuré.",
      });
      return;
    }
    res.status(500).json({ error: "InternalError", message: "Erreur lors de l’enregistrement du document." });
  }
});

// POST /kyc/kyb — save KYB step 2 (business info + docs + signature)
router.post("/kyb", authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    businessDescription: z.string().min(10).max(4000),
    businessWebsite:     z.string().max(500).optional().default(""),
    businessCategory:    z.string().min(1).max(200),
    businessType:        z.string().min(1).max(100),
    niuNumber:           z.string().min(1).max(100),
    rccmNumber:          z.string().max(100).optional().default(""),
    signatureData:       z.string().min(1),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Données invalides", issues: parse.error.issues });
    return;
  }

  const { businessDescription, businessWebsite, businessCategory, businessType, niuNumber, rccmNumber,
    signatureData } = parse.data;
  if (businessWebsite && !(await isSafeWebhookTarget(businessWebsite))) {
    res.status(400).json({
      error: "ValidationError",
      message: "Le site de l’entreprise doit être une URL HTTPS publique sans identifiants.",
    });
    return;
  }
  const signatureFile = validateKycUpload(
    "signature.png",
    signatureData,
    [KYC_UPLOAD_MIME_TYPES.png],
    512 * 1024,
  );
  if (!signatureFile) {
    res.status(400).json({
      error: "ValidationError",
      message: "Signature invalide : fournissez une image PNG valide de 512 Ko maximum.",
    });
    return;
  }

  let newSignatureReference: string | null = null;
  let kybProfilePersisted = false;
  try {
    const previousProfile = await pgQuery<{ kyb_status: string | null; signature_data: string | null }>(
      `SELECT kyb_status, signature_data FROM kyc_profiles WHERE user_id = $1 LIMIT 1`,
      [req.userId],
    );
    const isNewKybRequest = previousProfile.rows[0]?.kyb_status !== "PENDING";

    const uploadedDocs = await db.select({ type: kycDocumentsTable.type })
      .from(kycDocumentsTable)
      .where(eq(kycDocumentsTable.userId, req.userId!));
    const uploadedTypes = new Set(uploadedDocs.map((doc) => doc.type));
    const missingDocs = KYB_DOC_TYPES.filter((docType) => !uploadedTypes.has(docType));
    if (missingDocs.length > 0) {
      res.status(400).json({
        error: "ValidationError",
        message: "Tous les documents obligatoires doivent être téléversés avant la soumission.",
      });
      return;
    }

    const signatureObjectKey = buildKycR2ObjectKey("KYB_SIGNATURE", signatureFile.mimeType);
    await putKycR2Object(
      signatureObjectKey,
      uploadBytes(signatureFile.dataUrl),
      signatureFile.mimeType,
    );
    newSignatureReference = toKycR2StorageReference(signatureObjectKey);

    await pgQuery(`
      INSERT INTO kyc_profiles (user_id, business_description, business_website, business_category, business_type, niu_number, rccm_number, signature_data, kyb_status, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING', NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        business_description = EXCLUDED.business_description,
        business_website = EXCLUDED.business_website,
        business_category = EXCLUDED.business_category,
        business_type = EXCLUDED.business_type,
        niu_number = EXCLUDED.niu_number,
        rccm_number = EXCLUDED.rccm_number,
        signature_data = EXCLUDED.signature_data,
        kyb_status = 'PENDING',
        updated_at = NOW()
    `, [
      req.userId,
      businessDescription,
      businessWebsite,
      businessCategory,
      businessType,
      niuNumber,
      rccmNumber,
      newSignatureReference,
    ]);
    kybProfilePersisted = true;

    const previousSignatureReference = fromKycR2StorageReference(previousProfile.rows[0]?.signature_data);
    if (previousSignatureReference && previousProfile.rows[0]?.signature_data) {
      await removeReplacedReferences([previousProfile.rows[0].signature_data], req);
    }

    if (isNewKybRequest) {
      await createAdminNotification(
        "KYC",
        "Nouvelle demande KYB",
        `Le compte #${req.userId} a soumis ses informations d'entreprise.`,
      );
    }

    req.log.info({ userId: req.userId }, "KYB submitted");
    res.json({ success: true, message: "Informations d'entreprise enregistrées" });
  } catch (err) {
    if (!kybProfilePersisted && newSignatureReference) {
      await cleanUploadedReferences([newSignatureReference], req, "Could not clean up uncommitted KYB signature in R2");
    }
    req.log.error({ err }, "KYB error");
    if (err instanceof R2StorageConfigurationError) {
      res.status(503).json({
        error: "StorageUnavailable",
        message: "Le stockage sécurisé des documents n’est pas configuré.",
      });
      return;
    }
    res.status(500).json({ error: "InternalError", message: "Erreur lors de l'enregistrement" });
  }
});

// DELETE /kyc/:id — delete a document
router.delete("/:id", authMiddleware, async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "ValidationError", message: "ID invalide" });
    return;
  }

  try {
    const [doc] = await db.select().from(kycDocumentsTable)
      .where(and(eq(kycDocumentsTable.id, id), eq(kycDocumentsTable.userId, req.userId!)))
      .limit(1);

    if (!doc) {
      res.status(404).json({ error: "NotFound", message: "Document introuvable" });
      return;
    }

    if (doc.status === "VERIFIED") {
      res.status(400).json({ error: "Forbidden", message: "Impossible de supprimer un document vérifié" });
      return;
    }

    await db.delete(kycDocumentsTable).where(eq(kycDocumentsTable.id, id));
    try {
      await deleteKycR2Reference(doc.fileData);
    } catch (error) {
      req.log.error(
        { err: error, docId: id, objectReference: doc.fileData },
        "KYC document removed from database but R2 cleanup failed",
      );
      res.status(500).json({
        error: "StorageCleanupIncomplete",
        message: "Le document a été retiré du dossier, mais sa suppression du stockage externe a échoué.",
      });
      return;
    }
    res.json({ success: true, message: "Document supprimé" });
  } catch (err) {
    req.log.error({ err }, "KYC delete error");
    res.status(500).json({ error: "InternalError", message: "Failed to delete document" });
  }
});

export default router;
