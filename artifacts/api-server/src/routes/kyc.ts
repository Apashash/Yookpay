import { Router } from "express";
import { pgQuery } from "@workspace/db";
import { db } from "@workspace/db";
import { kycDocumentsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { authMiddleware, type AuthRequest } from "../middlewares/authMiddleware";
import { z } from "zod";
import { createAdminNotification } from "../lib/notify";
import { KYC_UPLOAD_MIME_TYPES, validateKycUpload } from "../lib/kycUpload";

const router = Router();

const KYC_DOC_TYPES = ["ID_FRONT", "ID_BACK"] as const;
const KYB_DOC_TYPES = ["KYB_STATUTS", "KYB_RCCM", "KYB_NIU", "KYB_PLAN_LOC", "KYB_CONTRACT", "KYB_DECLARATION"] as const;
const ALL_DOC_TYPES = [...KYC_DOC_TYPES, ...KYB_DOC_TYPES] as const;
type DocType = typeof ALL_DOC_TYPES[number];

// GET /kyc — return profile + docs
router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const profileRes = await pgQuery(
      `SELECT * FROM kyc_profiles WHERE user_id = $1 LIMIT 1`,
      [req.userId]
    );
    const raw = profileRes.rows[0] ?? null;
    const profile = raw ? {
      userId:              raw.user_id,
      fullName:            raw.full_name,
      dateOfBirth:         raw.date_of_birth,
      docType:             raw.doc_type,
      docNumber:           raw.doc_number,
      kycStatus:           raw.kyc_status,
      kybStatus:           raw.kyb_status,
      businessDescription: raw.business_description,
      businessWebsite:     raw.business_website,
      businessCategory:    raw.business_category,
      businessType:        raw.business_type,
      niuNumber:           raw.niu_number,
      rccmNumber:          raw.rccm_number,
      signatureData:       raw.signature_data,
      adminNotes:          raw.admin_notes,
    } : null;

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

  try {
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

    // Upsert file docs
    for (const [docTypeKey, file] of safeFiles) {
      const existing = await db.select({ id: kycDocumentsTable.id, status: kycDocumentsTable.status })
        .from(kycDocumentsTable)
        .where(and(eq(kycDocumentsTable.userId, req.userId!), eq(kycDocumentsTable.type, docTypeKey)))
        .limit(1);

      if (existing.length > 0) {
        if (existing[0].status === "REJECTED") replacedRejectedDocument = true;
        await db.update(kycDocumentsTable)
          .set({ fileName: file.fileName, fileData: file.dataUrl, status: "PENDING", notes: null, updatedAt: new Date() })
          .where(eq(kycDocumentsTable.id, existing[0].id));
      } else {
        await db.insert(kycDocumentsTable)
          .values({ userId: req.userId!, type: docTypeKey, fileName: file.fileName, fileData: file.dataUrl, status: "PENDING" });
      }
    }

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
    req.log.error({ err }, "KYC identity error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de l'enregistrement" });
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
  const pdfOnly = docType === "KYB_STATUTS" || docType === "KYB_RCCM";
  const allowedTypes = pdfOnly
    ? [KYC_UPLOAD_MIME_TYPES.pdf]
    : [
        KYC_UPLOAD_MIME_TYPES.pdf,
        KYC_UPLOAD_MIME_TYPES.jpeg,
        KYC_UPLOAD_MIME_TYPES.png,
        KYC_UPLOAD_MIME_TYPES.webp,
      ];
  const validatedFile = validateKycUpload(name, data, allowedTypes, 50 * 1024 * 1024);
  if (!validatedFile) {
    res.status(400).json({
      error: "ValidationError",
      message: "Fichier refusé : type non autorisé, contenu invalide ou taille supérieure à 50 Mo.",
    });
    return;
  }

  try {
    const existing = await db.select({ id: kycDocumentsTable.id, status: kycDocumentsTable.status })
      .from(kycDocumentsTable)
      .where(and(eq(kycDocumentsTable.userId, req.userId!), eq(kycDocumentsTable.type, docType)))
      .limit(1);

    const replacedRejectedDocument = existing[0]?.status === "REJECTED";
    if (existing.length > 0) {
      await db.update(kycDocumentsTable)
        .set({ fileName: validatedFile.fileName, fileData: validatedFile.dataUrl, status: "PENDING", notes: null, updatedAt: new Date() })
        .where(eq(kycDocumentsTable.id, existing[0].id));
    } else {
      await db.insert(kycDocumentsTable)
        .values({ userId: req.userId!, type: docType, fileName: validatedFile.fileName, fileData: validatedFile.dataUrl, status: "PENDING" });
    }

    await pgQuery(
      `UPDATE kyc_profiles SET kyb_status = 'PENDING', updated_at = NOW() WHERE user_id = $1`,
      [req.userId],
    );

    if (replacedRejectedDocument) {
      await createAdminNotification(
        "KYC",
        "Document d’entreprise renvoyé",
        `Le compte #${req.userId} a renvoyé un document d’entreprise à vérifier.`,
      );
    }

    res.json({ success: true, type: docType });
  } catch (err) {
    req.log.error({ err, docType }, "KYB document upload error");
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

  try {
    const previousProfile = await pgQuery<{ kyb_status: string | null }>(
      `SELECT kyb_status FROM kyc_profiles WHERE user_id = $1 LIMIT 1`,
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
    `, [req.userId, businessDescription, businessWebsite, businessCategory, businessType, niuNumber, rccmNumber, signatureData]);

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
    req.log.error({ err }, "KYB error");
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
    res.json({ success: true, message: "Document supprimé" });
  } catch (err) {
    req.log.error({ err }, "KYC delete error");
    res.status(500).json({ error: "InternalError", message: "Failed to delete document" });
  }
});

export default router;
