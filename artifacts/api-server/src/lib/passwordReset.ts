import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const SUPPORT_EMAIL = "support@yookpay.com";

export const PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
export const PASSWORD_RESET_PURPOSE = "PASSWORD_RESET";
export const PASSWORD_RESET_ATTEMPT_PURPOSE = "PASSWORD_RESET_ATTEMPT";
export const PASSWORD_RESET_LINK_PURPOSE = "PASSWORD_RESET_LINK";
export const PASSWORD_RESET_LINK_OLD_PURPOSE = "RESET_LINK_OLD";
export const PASSWORD_RESET_LINK_USED_PURPOSE = "RESET_LINK_USED";
export const PASSWORD_RESET_LINK_FAILED_PURPOSE = "RESET_LINK_FAILED";

export function createPasswordResetToken(): string {
  return randomBytes(32).toString("base64url");
}

export function createPasswordResetCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashPasswordResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPasswordResetCode(
  code: string,
  userId: number,
  secret = process.env.SESSION_SECRET,
): string {
  if (!/^\d{6}$/.test(code) || !Number.isSafeInteger(userId) || userId < 1) {
    throw new Error("Invalid password reset code input.");
  }
  if (!secret) {
    throw new Error("The password reset code signing key is not configured.");
  }

  const salt = randomBytes(8).toString("hex");
  const digest = createHmac("sha256", secret)
    .update(`${PASSWORD_RESET_PURPOSE}:${userId}:${code}:${salt}`)
    .digest("hex")
    .slice(0, 48);
  return `${salt}${digest}`;
}

export function verifyPasswordResetCode(
  code: string,
  userId: number,
  storedHash: string,
  secret = process.env.SESSION_SECRET,
): boolean {
  if (
    !/^\d{6}$/.test(code) ||
    !Number.isSafeInteger(userId) ||
    userId < 1 ||
    !/^[a-f0-9]{64}$/.test(storedHash) ||
    !secret
  ) {
    return false;
  }

  const salt = storedHash.slice(0, 16);
  const expected = createHmac("sha256", secret)
    .update(`${PASSWORD_RESET_PURPOSE}:${userId}:${code}:${salt}`)
    .digest()
    .subarray(0, 24);
  const actual = Buffer.from(storedHash.slice(16), "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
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
  code: string,
  baseUrl = process.env.PASSWORD_RESET_BASE_URL,
  isProduction = process.env.NODE_ENV === "production",
  linkToken?: string,
): string {
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Password reset codes must contain six digits.");
  }
  if (linkToken !== undefined && !/^[A-Za-z0-9_-]{40,128}$/.test(linkToken)) {
    throw new Error("Password reset link tokens must be URL-safe.");
  }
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
  const fragment = new URLSearchParams({ code });
  if (linkToken) fragment.set("link", linkToken);
  url.hash = fragment.toString();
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
  code: string,
  options: {
    apiKey?: string;
    fromEmail?: string;
    fetcher?: typeof fetch;
  } = {},
): Promise<void> {
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Password reset emails require a six-digit code.");
  }
  const apiKey = options.apiKey ?? process.env.RESEND_API_KEY?.trim();
  const fromEmail = options.fromEmail ?? process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !fromEmail) {
    throw new Error("Password reset email provider is not configured.");
  }

  const fetcher = options.fetcher ?? fetch;
  const safeUrl = escapeHtml(resetUrl);
  const safeCode = escapeHtml(code);
  const htmlBody = [
    "<p>Vous avez demandé à réinitialiser le mot de passe de votre compte YookPay.</p>",
    "<p>Votre code de vérification à 6 chiffres :</p>",
    `<p style="font-size:28px;font-weight:700;letter-spacing:6px">${safeCode}</p>`,
    "<p>Cliquez sur le bouton : votre adresse email et le code seront préremplis. Cliquez ensuite sur « Continuer ».</p>",
    `<p style="margin:24px 0"><a href="${safeUrl}" role="button" style="display:inline-block;background-color:#d7ee81;border:1px solid #c5df65;border-radius:9999px;color:#111;text-decoration:none;font-weight:700;padding:14px 24px">Réinitialiser mon mot de passe</a></p>`,
    "<p>Si le bouton ne s’ouvre pas, copiez le lien complet ci-dessous dans votre navigateur :</p>",
    `<p style="word-break:break-all;overflow-wrap:anywhere"><a href="${safeUrl}" style="color:#2563eb">${safeUrl}</a></p>`,
    "<p>Le code expire dans 30 minutes et ne peut être utilisé qu’une seule fois. Si vous n’avez pas fait cette demande, ignorez cet email.</p>",
    `<hr style="border:0;border-top:1px solid #e5e7eb;margin:24px 0">`,
    `<p style="font-size:13px;color:#64748b">Besoin d’aide ? Contactez le service client : <a href="mailto:${SUPPORT_EMAIL}" style="color:#2563eb">${SUPPORT_EMAIL}</a></p>`,
  ].join("");
  const textBody = [
    "Vous avez demandé à réinitialiser le mot de passe de votre compte YookPay.",
    `Votre code de vérification à 6 chiffres : ${code}`,
    `Cliquez sur le bouton/lien pour préremplir votre adresse email et le code, puis cliquez sur « Continuer » : ${resetUrl}`,
    `Lien à copier si le bouton ne s’ouvre pas : ${resetUrl}`,
    "Le code expire dans 30 minutes et ne peut être utilisé qu’une seule fois. Si vous n’avez pas fait cette demande, ignorez cet email.",
    `Besoin d’aide ? Contactez le service client : ${SUPPORT_EMAIL}`,
  ].join("\n\n");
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
      html: htmlBody,
      text: textBody,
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
