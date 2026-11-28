import { createHash, randomBytes } from "node:crypto";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

export const PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
export const PASSWORD_RESET_PURPOSE = "PASSWORD_RESET";

export function createPasswordResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashPasswordResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isPasswordResetEmailConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(
    env.RESEND_API_KEY?.trim() &&
    env.RESEND_FROM_EMAIL?.trim() &&
    env.PASSWORD_RESET_BASE_URL?.trim(),
  );
}

export function buildPasswordResetUrl(
  token: string,
  baseUrl = process.env.PASSWORD_RESET_BASE_URL,
  isProduction = process.env.NODE_ENV === "production",
): string {
  if (!baseUrl?.trim()) {
    throw new Error("Password reset base URL is not configured.");
  }

  const url = new URL("/reset-password", baseUrl);
  if (
    isProduction &&
    (url.protocol !== "https:" ||
      (url.hostname !== "yookpay.com" && !url.hostname.endsWith(".yookpay.com")) ||
      url.port !== "")
  ) {
    throw new Error("Password reset URLs must use a YookPay HTTPS origin in production.");
  }
  url.searchParams.set("token", token);
  return url.toString();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendPasswordResetEmail(
  email: string,
  resetUrl: string,
  options: {
    apiKey?: string;
    fromEmail?: string;
    fetcher?: typeof fetch;
  } = {},
): Promise<void> {
  const apiKey = options.apiKey ?? process.env.RESEND_API_KEY?.trim();
  const fromEmail = options.fromEmail ?? process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !fromEmail) {
    throw new Error("Password reset email provider is not configured.");
  }

  const fetcher = options.fetcher ?? fetch;
  const safeUrl = escapeHtml(resetUrl);
  const response = await fetcher(RESEND_EMAILS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [email],
      subject: "Réinitialisation de votre mot de passe YookPay",
      html: `<p>Vous avez demandé à réinitialiser le mot de passe de votre compte YookPay.</p><p><a href="${safeUrl}">Choisir un nouveau mot de passe</a></p><p>Ce lien expire dans 30 minutes et ne peut être utilisé qu’une seule fois. Si vous n’avez pas fait cette demande, ignorez cet email.</p>`,
      text: `Vous avez demandé à réinitialiser le mot de passe de votre compte YookPay.\n\nChoisir un nouveau mot de passe : ${resetUrl}\n\nCe lien expire dans 30 minutes et ne peut être utilisé qu’une seule fois. Si vous n’avez pas fait cette demande, ignorez cet email.`,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw Object.assign(new Error("Resend rejected a password reset email."), {
      code: "RESEND_EMAIL_FAILED",
      status: response.status,
    });
  }
}
