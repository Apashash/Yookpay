import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getRequestSessionToken } from "../lib/authCookies";
import { getJwtSecret } from "../lib/authSecrets";
import { hasActiveAuthSession } from "../lib/authSessions";
import { isValidAuthSessionId } from "../lib/authSessionUtils";

export { getJwtSecret } from "../lib/authSecrets";

function sessionBinding(passwordHash: string, secret: string): string {
  return createHmac("sha256", secret).update(passwordHash).digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

export function isSessionBoundToPassword(
  session: string | undefined,
  passwordHash: string,
  secret: string,
): boolean {
  return Boolean(session) && safeEqual(session!, sessionBinding(passwordHash, secret));
}

export interface AuthRequest extends Request {
  userId?: number;
  sessionId?: string;
}

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const secret = getJwtSecret();
  if (!secret) {
    res.status(503).json({ error: "AuthUnavailable", message: "L’authentification n’est pas configurée de façon sécurisée." });
    return;
  }

  const token = getRequestSessionToken(req);
  if (!token) {
    res.status(401).json({ error: "Unauthorized", message: "Missing or invalid token" });
    return;
  }

  let payload: { userId?: number; session?: string; sessionId?: string; purpose?: string };
  try {
    payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as typeof payload;
    if (
      !Number.isSafeInteger(payload.userId) ||
      !payload.session ||
      !isValidAuthSessionId(payload.sessionId) ||
      payload.purpose
    ) {
      throw new Error("Invalid session claims");
    }
  } catch {
    res.status(401).json({ error: "Unauthorized", message: "Invalid or expired token" });
    return;
  }
  try {
    if (!(await hasActiveAuthSession(payload.userId!, payload.sessionId!))) {
      res.status(401).json({ error: "Unauthorized", message: "Session révoquée ou expirée. Veuillez vous reconnecter." });
      return;
    }
    const [user] = await db.select({
      id: usersTable.id,
      status: usersTable.status,
      passwordHash: usersTable.passwordHash,
    })
      .from(usersTable).where(eq(usersTable.id, payload.userId!)).limit(1);
    if (!user) {
      res.status(401).json({ error: "Unauthorized", message: "Ce compte n’existe plus." });
      return;
    }
    if (user.status !== "ACTIVE") {
      res.status(403).json({ error: "Forbidden", message: "Ce compte n’est pas actif." });
      return;
    }
    if (!isSessionBoundToPassword(payload.session, user.passwordHash, secret)) {
      res.status(401).json({ error: "Unauthorized", message: "Session révoquée. Veuillez vous reconnecter." });
      return;
    }
    req.userId = payload.userId;
    req.sessionId = payload.sessionId;
    next();
  } catch {
    res.status(500).json({ error: "InternalError", message: "Impossible de vérifier le compte." });
  }
}

export function signToken(userId: number, passwordHash: string, sessionId: string): string {
  const secret = getJwtSecret();
  if (!secret) throw new Error("Secure authentication secret is not configured");
  if (!isValidAuthSessionId(sessionId)) throw new Error("Invalid authentication session identifier");
  return jwt.sign({ userId, session: sessionBinding(passwordHash, secret), sessionId }, secret, {
    algorithm: "HS256",
    expiresIn: "7d",
  });
}

export function signAdminMfaSetupToken(userId: number, passwordHash: string): string {
  const secret = getJwtSecret();
  if (!secret) throw new Error("Secure authentication secret is not configured");
  return jwt.sign(
    {
      userId,
      session: sessionBinding(passwordHash, secret),
      purpose: "ADMIN_TOTP_SETUP",
    },
    secret,
    { algorithm: "HS256", expiresIn: "10m" },
  );
}
