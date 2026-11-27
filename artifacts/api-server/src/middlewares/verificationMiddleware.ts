import type { NextFunction, Request, RequestHandler, Response } from "express";
import { db } from "@workspace/db";
import { kycProfilesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import type { AuthRequest } from "./authMiddleware";
import { logger } from "../lib/logger";

export type VerificationLevel = "kyc" | "kyb";

export async function getMissingVerification(
  userId: number,
  level: VerificationLevel,
): Promise<VerificationLevel | null> {
  const [profile] = await db
    .select({
      kycStatus: kycProfilesTable.kycStatus,
      kybStatus: kycProfilesTable.kybStatus,
    })
    .from(kycProfilesTable)
    .where(eq(kycProfilesTable.userId, userId))
    .limit(1);

  const isApproved = (status: string | null | undefined) =>
    status === "APPROVED" || status === "VERIFIED";
  if (!isApproved(profile?.kycStatus)) return "kyc";
  if (level === "kyb" && !isApproved(profile?.kybStatus)) return "kyb";
  return null;
}

export function verificationRequiredError(level: VerificationLevel) {
  return {
    error: "VerificationRequired",
    level,
    message: level === "kyb"
      ? "Une vérification KYC et KYB approuvée est requise pour accéder à cette fonctionnalité."
      : "Une vérification KYC approuvée est requise pour accéder à cette fonctionnalité.",
  };
}

export function requireVerification(level: VerificationLevel): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const userId = (req as AuthRequest).userId;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized", message: "Authentification requise." });
      return;
    }

    try {
      const missingLevel = await getMissingVerification(userId, level);
      if (missingLevel) {
        res.status(403).json(verificationRequiredError(missingLevel));
        return;
      }
      next();
    } catch (err) {
      logger.error({ err, path: req.path }, "Verification status check failed");
      res.status(503).json({
        error: "VerificationStatusUnavailable",
        message: "Impossible de vérifier votre statut de vérification. Réessayez plus tard.",
      });
    }
  };
}
