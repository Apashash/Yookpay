import { createHash, randomBytes } from "node:crypto";
import type { NextFunction, Response } from "express";
import type { AuthRequest } from "./authMiddleware";

const IDLE_TTL_MS = 30 * 60 * 1000;
const MAX_TTL_MS = 12 * 60 * 60 * 1000;
const ACCESS_TOKEN_HEADER = "x-admin-panel-token";

type AccessGrant = {
  adminId: number;
  expiresAt: number;
  maxExpiresAt: number;
};

const accessGrants = new Map<string, AccessGrant>();

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function removeExpiredGrants(now: number): void {
  for (const [digest, grant] of accessGrants) {
    if (grant.expiresAt <= now || grant.maxExpiresAt <= now) {
      accessGrants.delete(digest);
    }
  }
}

export function issueAdminPanelAccessToken(adminId: number, now = Date.now()): string {
  if (!Number.isSafeInteger(adminId) || adminId <= 0) {
    throw new Error("Invalid administrator identity.");
  }

  removeExpiredGrants(now);
  const token = randomBytes(32).toString("base64url");
  accessGrants.set(hashToken(token), {
    adminId,
    expiresAt: now + IDLE_TTL_MS,
    maxExpiresAt: now + MAX_TTL_MS,
  });
  return token;
}

export function hasAdminPanelAccess(
  token: string,
  adminId: number,
  now = Date.now(),
): boolean {
  if (!token || token.length > 100 || !Number.isSafeInteger(adminId)) return false;

  const digest = hashToken(token);
  const grant = accessGrants.get(digest);
  if (!grant) return false;
  if (grant.adminId !== adminId) return false;
  if (grant.expiresAt <= now || grant.maxExpiresAt <= now) {
    accessGrants.delete(digest);
    return false;
  }

  grant.expiresAt = Math.min(now + IDLE_TTL_MS, grant.maxExpiresAt);
  return true;
}

export function revokeAdminPanelAccessToken(token: string, adminId: number): void {
  if (!token || token.length > 100) return;
  const digest = hashToken(token);
  if (accessGrants.get(digest)?.adminId === adminId) {
    accessGrants.delete(digest);
  }
}

export function adminPanelAccessMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  if (req.method.toUpperCase() === "OPTIONS") {
    next();
    return;
  }

  const token = req.get(ACCESS_TOKEN_HEADER) ?? "";
  if (!req.userId || !hasAdminPanelAccess(token, req.userId)) {
    res.status(428).json({
      error: "AdminPanelPinRequired",
      code: "ADMIN_PANEL_PIN_REQUIRED",
      message: "Saisissez le code PIN pour accéder au panneau administrateur.",
    });
    return;
  }

  next();
}

export const ADMIN_PANEL_ACCESS_TOKEN_HEADER = ACCESS_TOKEN_HEADER;
export const ADMIN_PANEL_ACCESS_IDLE_TTL_SECONDS = IDLE_TTL_MS / 1000;
