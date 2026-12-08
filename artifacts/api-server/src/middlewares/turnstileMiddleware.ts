import type { NextFunction, Request, Response } from "express";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const PRODUCTION_HOSTNAMES = new Set([
  "yookpay.com",
  "www.yookpay.com",
  "pay.yookpay.com",
  "backoffice-ashtech.yookpay.com",
  "ashtech-backadmin.yookpay.com",
]);

type TurnstileResult = {
  success?: boolean;
  action?: string;
  hostname?: string;
};

export type TurnstileCheck = "valid" | "invalid" | "unavailable" | "not_configured";

export async function checkTurnstileToken(
  token: unknown,
  expectedAction: string,
): Promise<TurnstileCheck> {
  const secret = (process.env.TURNSTILE_SECRET_KEY ?? "").trim();
  if (secret.length < 32) return "not_configured";
  if (typeof token !== "string" || token.length < 1 || token.length > 2048) return "invalid";

  try {
    const payload = new URLSearchParams({ secret, response: token });
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: payload,
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return "unavailable";

    const result = await response.json() as TurnstileResult;
    if (result.success !== true || result.action !== expectedAction) return "invalid";

    const hostname = String(result.hostname ?? "").toLowerCase().replace(/\.$/, "");
    const allowedHostnames = new Set(PRODUCTION_HOSTNAMES);
    if (process.env.NODE_ENV !== "production") {
      allowedHostnames.add("localhost");
      allowedHostnames.add("127.0.0.1");
      if (hostname.endsWith(".replit.dev") || hostname.endsWith(".replit.app")) {
        return "valid";
      }
    }
    return allowedHostnames.has(hostname) ? "valid" : "invalid";
  } catch {
    return "unavailable";
  }
}

export function requireTurnstile(expectedAction: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const result = await checkTurnstileToken(req.body?.turnstileToken, expectedAction);
    if (result === "valid") {
      next();
      return;
    }
    if (result === "not_configured" || result === "unavailable") {
      req.log?.error({ action: expectedAction, result }, "Turnstile verification unavailable");
      res.status(503).json({
        error: "BotProtectionUnavailable",
        message: "La vérification anti-robot est momentanément indisponible.",
      });
      return;
    }
    req.log?.warn({ action: expectedAction }, "Turnstile verification rejected");
    res.status(403).json({
      error: "BotVerificationFailed",
      message: "Veuillez valider la vérification anti-robot puis réessayer.",
    });
  };
}
