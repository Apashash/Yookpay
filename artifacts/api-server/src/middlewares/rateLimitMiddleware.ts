import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { createHash } from "node:crypto";

export const globalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    req.method === "OPTIONS" ||
    req.path.startsWith("/api/ipn/") ||
    req.path === "/api/telegram/webhook" ||
    req.path === "/api/izipay/webhook",
  message: { error: "TooManyRequests", message: "Too many requests, please try again later." },
});

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  message: { error: "TooManyRequests", message: "Too many authentication attempts. Please wait 15 minutes." },
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
});

export const passwordResetRequestRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  message: { error: "TooManyRequests", message: "Trop de demandes. Réessayez dans 15 minutes." },
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
});

export const accountSecurityRequestRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  message: { error: "TooManyRequests", message: "Trop de demandes de code. Réessayez dans 15 minutes." },
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
});

export const passwordResetCompleteRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  message: { error: "TooManyRequests", message: "Trop de tentatives. Réessayez dans 15 minutes." },
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
});

export const transactionRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  message: { error: "TooManyRequests", message: "Transaction rate limit exceeded. Max 5 transactions per minute." },
  keyGenerator: (req) => {
    const authReq = req as { userId?: number };
    return authReq.userId ? `user-${authReq.userId}` : ipKeyGenerator(req.ip ?? "");
  },
  validate: { xForwardedForHeader: false },
});

export const publicPaymentRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: { error: "TooManyRequests", message: "Trop de tentatives de paiement. Réessayez dans une minute." },
});

export const publicReadRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: { error: "TooManyRequests", message: "Trop de requêtes. Réessayez dans une minute." },
});

export const merchantApiRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  keyGenerator: (req) => {
    const key = req.headers["x-api-key"];
    const rawKey = Array.isArray(key) ? key[0] : key;
    return rawKey
      ? `merchant-${createHash("sha256").update(rawKey).digest("hex")}`
      : `ip-${ipKeyGenerator(req.ip ?? "")}`;
  },
  message: { error: "TooManyRequests", message: "Limite d’appels marchands atteinte. Réessayez dans une minute." },
});

export const providerWebhookRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
  message: { error: "TooManyRequests", message: "Trop de notifications fournisseur." },
});
