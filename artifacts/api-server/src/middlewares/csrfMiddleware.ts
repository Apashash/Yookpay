import type { NextFunction, Request, Response } from "express";
import { validateCsrfToken } from "../lib/authCookies";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const PUBLIC_PAYMENT_LINK_PATH =
  /^\/api\/payment-links\/public\/[^/]+\/(?:pay|pay-card|pay-crypto)$/;
const PUBLIC_PAYMENT_LINK_ORIGIN = "https://pay.yookpay.com";

function cookieName(req: Request): string {
  const secure =
    process.env.NODE_ENV === "production" ||
    req.secure ||
    req.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
  return `${secure ? "__Host-yookpay_" : "yookpay_"}csrf`;
}

function isServerToServerRequest(req: Request): boolean {
  const path = req.path;
  return path.startsWith("/api/ipn/") ||
    path === "/api/izipay/webhook" ||
    path === "/api/transactions/webhook" ||
    path === "/api/telegram/webhook" ||
    path.startsWith("/api/merchant/");
}

function isTrustedPublicPaymentRequest(req: Request): boolean {
  if (
    req.method.toUpperCase() !== "POST" ||
    !PUBLIC_PAYMENT_LINK_PATH.test(req.path)
  ) {
    return false;
  }

  const origin = req.get("origin");
  if (origin === PUBLIC_PAYMENT_LINK_ORIGIN) return true;
  if (!origin || process.env.NODE_ENV === "production") return false;

  try {
    const parsedOrigin = new URL(origin);
    const hostname = parsedOrigin.hostname.toLowerCase();
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return parsedOrigin.protocol === "http:" || parsedOrigin.protocol === "https:";
    }
    return parsedOrigin.protocol === "https:" &&
      (hostname.endsWith(".replit.dev") || hostname.endsWith(".replit.app"));
  } catch {
    return false;
  }
}

export function csrfMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (
    SAFE_METHODS.has(req.method.toUpperCase()) ||
    isServerToServerRequest(req) ||
    isTrustedPublicPaymentRequest(req)
  ) {
    next();
    return;
  }

  const cookie = req.cookies?.[cookieName(req)] as string | undefined;
  const header = req.get("x-csrf-token");
  if (!validateCsrfToken(header, cookie)) {
    res.status(403).json({
      error: "CsrfValidationFailed",
      message: "Requête refusée. Rechargez la page et réessayez.",
    });
    return;
  }

  next();
}
