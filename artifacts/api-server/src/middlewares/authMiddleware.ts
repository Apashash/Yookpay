import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getRequestSessionToken } from "../lib/authCookies";
import { getJwtSecret } from "../lib/authSecrets";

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

  let payload: { userId?: number; session?: string; purpose?: string };
  try {
    payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as typeof payload;
    if (!Number.isSafeInteger(payload.userId) || !payload.session || payload.purpose) {
      throw new Error("Invalid session claims");
    }
  } catch {
    res.status(401).json({ error: "Unauthorized", message: "Invalid or expired token" });
    return;
  }
  try {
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
    next();
  } catch {
    res.status(500).json({ error: "InternalError", message: "Impossible de vérifier le compte." });
  }
}

export function signToken(userId: number, passwordHash: string): string {
  const secret = getJwtSecret();
  if (!secret) throw new Error("Secure authentication secret is not configured");
  return jwt.sign({ userId, session: sessionBinding(passwordHash, secret) }, secret, {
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
