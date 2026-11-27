export type PixPayEnvironmentSource =
  | "explicit-production"
  | "hostinger-production-fallback"
  | "disabled";

const YOOKPAY_PRODUCTION_DOMAIN = /(^|\.)yookpay\.com$/i;

function isYookPayProductionUrl(value: string | undefined): boolean {
  if (!value) return false;

  try {
    const url = new URL(value);
    return url.protocol === "https:" && YOOKPAY_PRODUCTION_DOMAIN.test(url.hostname);
  } catch {
    return false;
  }
}

export function initializePixPayEnvironment(
  env: NodeJS.ProcessEnv,
): PixPayEnvironmentSource {
  const configuredEnvironment = env.PIXPAY_ENV?.trim();

  if (configuredEnvironment) {
    env.PIXPAY_ENV = configuredEnvironment;
    return configuredEnvironment === "production"
      ? "explicit-production"
      : "disabled";
  }

  const nodeEnvironment = env.NODE_ENV?.trim().toLowerCase();
  const isYookPayHostingerProduction =
    !env.REPLIT_DEV_DOMAIN &&
    (!nodeEnvironment || nodeEnvironment === "production") &&
    isYookPayProductionUrl(env.APP_URL) &&
    env.YOOKPAY_DATABASE_DRIVER?.trim().toLowerCase() === "mysql" &&
    Boolean(env.HOSTINGER_MYSQL_DATABASE_URL?.trim()) &&
    ["XAF", "XOF", "CDF"].some((currency) =>
      Boolean(env[`PIXPAY_API_KEY_${currency}`]?.trim()),
    );

  if (!isYookPayHostingerProduction) {
    return "disabled";
  }

  // Hostinger can start an instance without a user-defined env var during a
  // rolling restart. Infer production only from the app's HTTPS domain,
  // MySQL production database, and a configured currency-specific PixPay key.
  env.PIXPAY_ENV = "production";
  return "hostinger-production-fallback";
}
