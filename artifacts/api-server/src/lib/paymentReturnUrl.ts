const ALLOWED_PRODUCTION_ORIGINS = new Set([
  "https://yookpay.com",
  "https://www.yookpay.com",
  "https://pay.yookpay.com",
  "https://backoffice-ashtech.yookpay.com",
  "https://ashtech-backadmin.yookpay.com",
]);

export function isSafePaymentReturnUrl(
  value: string,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (url.username || url.password || url.hash) return false;
  if (ALLOWED_PRODUCTION_ORIGINS.has(url.origin)) return true;

  const isLoopback =
    url.hostname === "localhost" ||
    url.hostname === "127.0.0.1" ||
    url.hostname === "::1" ||
    url.hostname === "[::1]";
  const isDevelopmentPreview =
    url.hostname.endsWith(".replit.dev") ||
    url.hostname.endsWith(".replit.app");
  return nodeEnv !== "production" &&
    (isLoopback || isDevelopmentPreview) &&
    (url.protocol === "http:" || url.protocol === "https:");
}
