import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

function getJwtSecret(): string | null {
  const secret = (process.env.JWT_SECRET ?? process.env.SESSION_SECRET ?? "").trim();
  return secret.length >= 32 ? secret : null;
}

export interface AuthRequest extends Request {
  userId?: number;
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const secret = getJwtSecret();
  if (!secret) {
    res.status(503).json({ error: "AuthUnavailable", message: "Authentication is not securely configured." });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized", message: "Missing or invalid token" });
    return;
  }

  const token = authHeader.substring(7);
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as { userId: number };
    if (!Number.isSafeInteger(payload.userId)) throw new Error("Invalid token subject");
    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ error: "Unauthorized", message: "Invalid or expired token" });
  }
}

export function signToken(userId: number): string {
  const secret = getJwtSecret();
  if (!secret) throw new Error("Secure authentication secret is not configured");
  return jwt.sign({ userId }, secret, { algorithm: "HS256", expiresIn: "7d" });
}
