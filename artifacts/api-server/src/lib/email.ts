import nodemailer, { type Transporter } from "nodemailer";

type AuthEmailKind = "verify" | "password-reset";

let cachedTransport: { key: string; transporter: Transporter } | null = null;

export function isEmailConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_PORT?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASSWORD &&
      process.env.SMTP_FROM?.trim(),
  );
}

function requiredEmailConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT ?? "465");
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  const from = process.env.SMTP_FROM?.trim();

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !password || !from) {
    throw new Error("Transactional email is not configured");
  }

  return { host, port, user, password, from };
}

function getTransport(config: ReturnType<typeof requiredEmailConfig>): Transporter {
  const key = [config.host, config.port, config.user, config.password].join("\n");
  if (cachedTransport?.key === key) return cachedTransport.transporter;

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  cachedTransport = { key, transporter };
  return transporter;
}

function authWebUrl(kind: AuthEmailKind, token: string): string {
  const base = (process.env.AUTH_WEB_URL ?? "https://backoffice-ashtech.yookpay.com").trim();
  const baseUrl = new URL(base);
  if (
    process.env.NODE_ENV === "production" &&
    (baseUrl.protocol !== "https:" ||
      baseUrl.hostname !== "backoffice-ashtech.yookpay.com" ||
      baseUrl.port ||
      baseUrl.username ||
      baseUrl.password)
  ) {
    throw new Error("Authentication email links must use the verified YookPay HTTPS portal");
  }
  const url = new URL(kind === "verify" ? "/verify-email" : "/reset-password", baseUrl);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function sendAuthEmail(to: string, kind: AuthEmailKind, token: string): Promise<void> {
  const config = requiredEmailConfig();
  const url = authWebUrl(kind, token);
  const isVerification = kind === "verify";
  const subject = isVerification ? "Confirmez votre adresse email YookPay" : "Réinitialisez votre mot de passe YookPay";
  const action = isVerification ? "Confirmer mon adresse" : "Choisir un nouveau mot de passe";
  const purpose = isVerification ? "confirmer votre adresse email" : "réinitialiser votre mot de passe";
  const expiry = isVerification ? "30 minutes" : "30 minutes";
  const escapedUrl = url
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  await getTransport(config).sendMail({
    from: config.from,
    to,
    subject,
    text: `Utilisez ce lien pour ${purpose} : ${url}\nCe lien expire dans ${expiry}. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
    html: `<!doctype html><html lang="fr"><body style="font-family:Arial,sans-serif;color:#191919"><h1>YookPay</h1><p>Utilisez le bouton ci-dessous pour ${purpose}.</p><p><a href="${escapedUrl}" style="display:inline-block;background:#cceb7a;padding:12px 20px;border-radius:8px;color:#191919;text-decoration:none">${action}</a></p><p>Ce lien expire dans ${expiry}. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p></body></html>`,
  });
}
