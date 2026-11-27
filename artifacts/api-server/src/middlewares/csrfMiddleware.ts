import type { NextFunction, Request, Response } from "express";
import { validateCsrfToken } from "../lib/authCookies";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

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
    path.startsWith("/api/merchant/");
}

export function csrfMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method.toUpperCase()) || isServerToServerRequest(req)) {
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
