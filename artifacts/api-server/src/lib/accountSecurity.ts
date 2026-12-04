import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const SUPPORT_EMAIL = "support@yookpay.com";

export const ACCOUNT_SECURITY_CODE_TTL_MS = 10 * 60 * 1000;

export const ACCOUNT_SECURITY_PURPOSES = {
  changePassword: {
    active: "ACC_PWD_CHANGE",
    old: "ACC_PWD_CHANGE_OLD",
    used: "ACC_PWD_CHANGE_USED",
    failed: "ACC_PWD_CHANGE_BAD",
    attempt: "ACC_PWD_ATTEMPT",
  },
  deleteAccount: {
    active: "ACC_DELETE",
    old: "ACC_DELETE_OLD",
    used: "ACC_DELETE_USED",
    failed: "ACC_DELETE_BAD",
    attempt: "ACC_DEL_ATTEMPT",
  },
} as const;

export type AccountSecurityAction = keyof typeof ACCOUNT_SECURITY_PURPOSES;

export function createAccountSecurityCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashAccountSecurityCode(
  code: string,
  userId: number,
  purpose: AccountSecurityAction,
  secret = process.env.SESSION_SECRET,
): string {
  if (!/^\d{6}$/.test(code) || !Number.isSafeInteger(userId) || userId < 1) {
    throw new Error("Invalid account security code input.");
  }
  if (!secret) {
    throw new Error("The account security code signing key is not configured.");
  }

  const salt = randomBytes(8).toString("hex");
  const digest = createHmac("sha256", secret)
    .update(`${purpose}:${userId}:${code}:${salt}`)
    .digest("hex")
    .slice(0, 48);
  return `${salt}${digest}`;
}

export function verifyAccountSecurityCode(
  code: string,
  userId: number,
  purpose: AccountSecurityAction,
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
    .update(`${purpose}:${userId}:${code}:${salt}`)
    .digest()
    .subarray(0, 24);
  const actual = Buffer.from(storedHash.slice(16), "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function isAccountSecurityEmailConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM_EMAIL?.trim());
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendAccountSecurityCodeEmail(
  email: string,
  code: string,
  action: AccountSecurityAction,
  options: {
    apiKey?: string;
    fromEmail?: string;
    fetcher?: typeof fetch;
  } = {},
): Promise<void> {
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Account security emails require a six-digit code.");
  }
  const apiKey = options.apiKey ?? process.env.RESEND_API_KEY?.trim();
  const fromEmail = options.fromEmail ?? process.env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !fromEmail) {
    throw new Error("Account security email delivery is not configured.");
  }

  const copy = action === "changePassword"
    ? {
        subject: "Code de sécurité pour votre mot de passe YookPay",
        action: "modifier le mot de passe de votre compte",
      }
    : {
        subject: "Code de confirmation de suppression de votre compte YookPay",
        action: "supprimer définitivement votre compte YookPay",
      };
  const safeCode = escapeHtml(code);
  const html = [
    `<p>Vous avez demandé à ${copy.action}.</p>`,
    "<p>Entrez ce code à 6 chiffres dans la fenêtre de confirmation :</p>",
    `<p style="font-size:28px;font-weight:700;letter-spacing:6px">${safeCode}</p>`,
    "<p>Le code expire dans 10 minutes et ne peut être utilisé qu’une seule fois. Si vous n’êtes pas à l’origine de cette demande, ignorez cet email et contactez le service client.</p>",
    `<hr style="border:0;border-top:1px solid #e5e7eb;margin:24px 0">`,
    `<p style="font-size:13px;color:#64748b">Besoin d’aide ? <a href="mailto:${SUPPORT_EMAIL}" style="color:#2563eb">${SUPPORT_EMAIL}</a></p>`,
  ].join("");
  const text = [
    `Vous avez demandé à ${copy.action}.`,
    `Votre code de confirmation à 6 chiffres : ${code}`,
    "Le code expire dans 10 minutes et ne peut être utilisé qu’une seule fois. Si vous n’êtes pas à l’origine de cette demande, ignorez cet email et contactez le service client.",
    `Besoin d’aide ? Contactez le service client : ${SUPPORT_EMAIL}`,
  ].join("\n\n");

  const response = await (options.fetcher ?? fetch)(RESEND_EMAILS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [email],
      subject: copy.subject,
      html,
      text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw Object.assign(new Error("Resend rejected an account security email."), {
      code: "RESEND_EMAIL_FAILED",
      status: response.status,
    });
  }
}
