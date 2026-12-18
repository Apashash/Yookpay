import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import rateLimit from "express-rate-limit";
import type { NextFunction, Response } from "express";
import type { AuthRequest } from "./authMiddleware";

const ACTION_TOKEN_TTL_MS = 90_000;
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const VERIFY_PATH = "/api/admin/action-pin/verify";
export const ADMIN_ACTION_PIN_MAX_FAILED_ATTEMPTS = 3;
export const ADMIN_ACTION_PIN_LOCKOUT_MS = 30 * 60 * 1000;
const actionTokens = new Map<
  string,
  { adminId: number; sessionHash: string; method: string; path: string; expiresAt: number }
>();

export const ADMIN_ACTION_TOKEN_HEADER = "x-admin-action-token";

export const adminActionPinVerifyRateLimit = rateLimit({
  windowMs: ADMIN_ACTION_PIN_LOCKOUT_MS,
  max: ADMIN_ACTION_PIN_MAX_FAILED_ATTEMPTS,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  message: {
    error: "TooManyRequests",
    code: "ADMIN_ACTION_PIN_RATE_LIMITED",
    message: "Trop de tentatives. Réessayez après le délai indiqué.",
  },
});

function hashActionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function normalizeAdminActionPath(path: string): string | null {
  try {
    return new URL(path, "http://localhost").pathname;
  } catch {
    return null;
  }
}

export function isAdminActionPinConfigured(): boolean {
  return /^\d{4}$/.test(process.env.ADMIN_ACTION_PIN?.trim() ?? "");
}

export function verifyAdminActionPin(candidate: string): boolean {
  const configured = process.env.ADMIN_ACTION_PIN?.trim() ?? "";
  if (!/^\d{4}$/.test(configured) || !/^\d{4}$/.test(candidate)) return false;
  return timingSafeEqual(Buffer.from(configured, "utf8"), Buffer.from(candidate, "utf8"));
}

export function issueAdminActionToken(
  scope: { adminId: number; sessionId: string; method: string; path: string },
  now = Date.now(),
): string {
  for (const [digest, record] of actionTokens) {
    if (record.expiresAt <= now) actionTokens.delete(digest);
  }

  const path = normalizeAdminActionPath(scope.path);
  if (!path || !scope.sessionId || !MUTATING_METHODS.has(scope.method.toUpperCase()) || path === VERIFY_PATH) {
    throw new Error("Invalid administrator action scope.");
  }

  const token = randomBytes(32).toString("base64url");
  actionTokens.set(hashActionToken(token), {
    adminId: scope.adminId,
    sessionHash: hashActionToken(scope.sessionId),
    method: scope.method.toUpperCase(),
    path,
    expiresAt: now + ACTION_TOKEN_TTL_MS,
  });
  return token;
}

export function consumeAdminActionToken(
  token: string,
  scope: { adminId: number; sessionId: string; method: string; path: string },
  now = Date.now(),
): boolean {
  if (!token || token.length > 100) return false;
  const digest = hashActionToken(token);
  const record = actionTokens.get(digest);
  if (!record) return false;

  // A token is single-use, even if the request tries to use it for another action.
  actionTokens.delete(digest);
  const path = normalizeAdminActionPath(scope.path);
  return Boolean(
    path &&
    record.expiresAt > now &&
    record.adminId === scope.adminId &&
    record.sessionHash === hashActionToken(scope.sessionId) &&
    record.method === scope.method.toUpperCase() &&
    record.path === path
  );
}

export function adminActionPinMiddleware(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void {
  const method = req.method.toUpperCase();
  if (!MUTATING_METHODS.has(method)) {
    next();
    return;
  }

  if (!isAdminActionPinConfigured()) {
    res.status(503).json({
      error: "AdminActionPinNotConfigured",
      code: "ADMIN_ACTION_PIN_NOT_CONFIGURED",
      message: "Le code de validation des actions admin n’est pas configuré sur le serveur.",
    });
    return;
  }

  const path = normalizeAdminActionPath(req.originalUrl);
  const token = req.get(ADMIN_ACTION_TOKEN_HEADER) ?? "";
  if (
    !path ||
    !req.userId ||
    !req.sessionId ||
    !consumeAdminActionToken(token, { adminId: req.userId, sessionId: req.sessionId, method, path })
  ) {
    res.status(428).json({
      error: "AdminActionPinRequired",
      code: "ADMIN_ACTION_PIN_REQUIRED",
      message: "Confirmez cette action avec le code administrateur à 4 chiffres.",
    });
    return;
  }

  next();
}
