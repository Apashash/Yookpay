export type PixPayEnvironmentSource =
  | "explicit-production"
  | "hostinger-production-fallback"
  | "disabled";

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

  const isReplitRuntime = [
    "REPLIT_DEV_DOMAIN",
    "REPLIT_DOMAINS",
    "REPL_ID",
    "REPLIT_DEPLOYMENT",
  ].some((name) => Boolean(env[name]?.trim()));
  const hasHostingerProductionConfiguration =
    !isReplitRuntime &&
    env.YOOKPAY_DATABASE_DRIVER?.trim().toLowerCase() === "mysql" &&
    Boolean(env.HOSTINGER_MYSQL_DATABASE_URL?.trim()) &&
    ["XAF", "XOF", "CDF"].some((currency) =>
      Boolean(env[`PIXPAY_API_KEY_${currency}`]?.trim()),
    );

  if (!hasHostingerProductionConfiguration) {
    return "disabled";
  }

  // Hostinger can start a process without a user-defined env var during a
  // restart. Its MySQL driver, production database URL, and PixPay key identify
  // the live configuration; Replit runtimes are explicitly excluded above.
  env.PIXPAY_ENV = "production";
  return "hostinger-production-fallback";
}
