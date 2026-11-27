import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { getJwtSecret } from "./authSecrets";

const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const CSRF_MAX_AGE_MS = 60 * 60 * 1000;

function isSecureRequest(req: Request): boolean {
  return process.env.NODE_ENV === "production" ||
    req.secure ||
    req.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
}

function cookieNames(req: Request) {
  const prefix = isSecureRequest(req) ? "__Host-yookpay_" : "yookpay_";
  return {
    session: `${prefix}session`,
    csrf: `${prefix}csrf`,
    secure: isSecureRequest(req),
  };
}

function cookieOptions(secure: boolean, maxAge: number) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

function signCsrfNonce(nonce: string, secret: string): string {
  return createHmac("sha256", secret).update(`yookpay-csrf:${nonce}`).digest("base64url");
}

export function validateCsrfToken(token: string | undefined, cookie: string | undefined): boolean {
  if (!token || !cookie || token.length > 256 || cookie.length > 256) return false;
  const tokenBytes = Buffer.from(token);
  const cookieBytes = Buffer.from(cookie);
  if (tokenBytes.length !== cookieBytes.length || !timingSafeEqual(tokenBytes, cookieBytes)) return false;

  const separator = cookie.lastIndexOf(".");
  if (separator < 1) return false;
  const nonce = cookie.slice(0, separator);
  const suppliedSignature = Buffer.from(cookie.slice(separator + 1));
  const secret = getJwtSecret();
  if (!secret) return false;
  const expectedSignature = Buffer.from(signCsrfNonce(nonce, secret));
  return suppliedSignature.length === expectedSignature.length &&
    timingSafeEqual(suppliedSignature, expectedSignature);
}

export function createCsrfCookie(req: Request, res: Response): string {
  const secret = getJwtSecret();
  if (!secret) throw new Error("Secure authentication secret is not configured");

  const names = cookieNames(req);
  const existing = req.cookies?.[names.csrf] as string | undefined;
  if (existing && validateCsrfToken(existing, existing)) return existing;

  const nonce = randomBytes(32).toString("base64url");
  const token = `${nonce}.${signCsrfNonce(nonce, secret)}`;
  res.cookie(names.csrf, token, cookieOptions(names.secure, CSRF_MAX_AGE_MS));
  return token;
}

export function setAuthSessionCookie(req: Request, res: Response, token: string): void {
  const names = cookieNames(req);
  res.cookie(names.session, token, cookieOptions(names.secure, SESSION_MAX_AGE_MS));
}

export function clearAuthCookies(req: Request, res: Response): void {
  const names = cookieNames(req);
  const options = { httpOnly: true, secure: names.secure, sameSite: "lax" as const, path: "/" };
  res.clearCookie(names.session, options);
  res.clearCookie(names.csrf, options);
}

export function getRequestSessionToken(req: Request): string | null {
  const names = cookieNames(req);
  const cookieToken = req.cookies?.[names.session] as string | undefined;
  if (cookieToken) return cookieToken;

  const authorization = req.headers.authorization;
  return authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
}
