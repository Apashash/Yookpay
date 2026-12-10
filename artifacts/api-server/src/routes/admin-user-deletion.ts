import { Router } from "express";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@workspace/db";
import {
  usersTable, apiKeysTable, notificationsTable, kycProfilesTable,
  kycDocumentsTable, userFeesTable, userOperatorFeesTable,
  cryptoExchangesTable, paymentLinksTable, transactionsTable, walletsTable,
} from "@workspace/db/schema";
import type { AuthRequest } from "../middlewares/authMiddleware";
import {
  deleteKycR2Reference,
  fromKycR2StorageReference,
} from "../lib/kycR2Storage";

const router = Router();

class DeletionError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Mounted behind the administrator authentication and role checks.
router.delete("/users/:id", async (req: AuthRequest, res) => {
  const id = z.coerce.number().int().positive().safeParse(req.params.id);
  const body = z.object({ confirmEmail: z.string().trim().email() }).safeParse(req.body);
  if (!id.success || !body.success) {
    res.status(400).json({ message: "Identifiant et adresse e-mail de confirmation requis." });
    return;
  }
  if (id.data === req.userId) {
    res.status(403).json({ message: "Vous ne pouvez pas supprimer votre propre compte ici." });
    return;
  }

  try {
    const r2References: string[] = [];
    await db.transaction(async (tx) => {
      const [user] = await tx.select({
        id: usersTable.id, email: usersTable.email, role: usersTable.role,
      }).from(usersTable).where(eq(usersTable.id, id.data)).for("update");
      if (!user) throw new DeletionError(404, "Utilisateur introuvable.");
      if (user.role !== "USER") {
        throw new DeletionError(403, "Les comptes administrateur ne peuvent pas être supprimés ici.");
      }
      if (body.data.confirmEmail.toLowerCase() !== user.email.trim().toLowerCase()) {
        throw new DeletionError(400, "L’adresse e-mail ne correspond pas au compte à supprimer.");
      }
      const [pending] = await tx.select({ id: transactionsTable.id })
        .from(transactionsTable).where(and(
          eq(transactionsTable.userId, user.id),
          eq(transactionsTable.status, "PENDING"),
        )).limit(1).for("update");
      if (pending) {
        throw new DeletionError(409, "Ce compte a une transaction en cours. Attendez sa résolution avant de le supprimer.");
      }

      const documents = await tx.select({ fileData: kycDocumentsTable.fileData })
        .from(kycDocumentsTable)
        .where(eq(kycDocumentsTable.userId, user.id));
      for (const document of documents) {
        if (fromKycR2StorageReference(document.fileData)) {
          r2References.push(document.fileData!);
        }
      }
      const profiles = await tx.select({ signatureData: kycProfilesTable.signatureData })
        .from(kycProfilesTable)
        .where(eq(kycProfilesTable.userId, user.id));
      for (const profile of profiles) {
        if (fromKycR2StorageReference(profile.signatureData)) {
          r2References.push(profile.signatureData!);
        }
      }

      // Explicit cleanup also covers installations created without cascade constraints.
      await tx.delete(apiKeysTable).where(eq(apiKeysTable.userId, user.id));
      await tx.delete(notificationsTable).where(eq(notificationsTable.userId, user.id));
      await tx.delete(kycDocumentsTable).where(eq(kycDocumentsTable.userId, user.id));
      await tx.delete(kycProfilesTable).where(eq(kycProfilesTable.userId, user.id));
      await tx.delete(userFeesTable).where(eq(userFeesTable.userId, user.id));
      await tx.delete(userOperatorFeesTable).where(eq(userOperatorFeesTable.userId, user.id));
      await tx.execute(sql`
        DELETE FROM wallet_ledger
        WHERE wallet_id IN (SELECT id FROM wallets WHERE user_id = ${user.id})
           OR transaction_id IN (SELECT id FROM transactions WHERE user_id = ${user.id})
      `);
      await tx.delete(cryptoExchangesTable).where(eq(cryptoExchangesTable.userId, user.id));
      await tx.delete(paymentLinksTable).where(eq(paymentLinksTable.userId, user.id));
      await tx.delete(transactionsTable).where(eq(transactionsTable.userId, user.id));
      await tx.delete(walletsTable).where(eq(walletsTable.userId, user.id));
      await tx.delete(usersTable).where(eq(usersTable.id, user.id));
    });

    const cleanupResults = await Promise.allSettled(r2References.map(deleteKycR2Reference));
    const failedReferences = cleanupResults.flatMap((result, index) =>
      result.status === "rejected" ? [r2References[index]] : [],
    );
    if (failedReferences.length > 0) {
      req.log.error(
        { failedCount: failedReferences.length, objectReferences: failedReferences },
        "Account was deleted but some KYC objects remain in R2",
      );
      res.status(500).json({
        error: "StorageCleanupIncomplete",
        message: "Le compte a été supprimé, mais certaines pièces restent à effacer du stockage externe.",
      });
      return;
    }

    req.log.info({ adminId: req.userId, targetUserId: id.data }, "User account permanently deleted");
    res.json({ success: true, message: "Le compte et ses données associées ont été supprimés définitivement." });
  } catch (error) {
    if (error instanceof DeletionError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    req.log.error({ err: error }, "Admin account deletion failed");
    res.status(500).json({ message: "Impossible de supprimer le compte. Aucune suppression partielle n’a été conservée." });
  }
});

export default router;
