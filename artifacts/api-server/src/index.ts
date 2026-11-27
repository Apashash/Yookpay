import app from "./app";
import { logger } from "./lib/logger";
import { startExpiryWorker } from "./lib/expiryWorker";
import { pgQuery, pool } from "@workspace/db";
import { initializePixPayEnvironment } from "./lib/pixpay-env";
import fs from "node:fs";
import path from "node:path";

const rawPort = process.env["PORT"] ?? process.env["port"] ?? "3000";
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function loadDotEnv(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  try {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const separator = trimmed.indexOf("=");
      if (separator <= 0) continue;

      const key = trimmed.slice(0, separator).trim();
      const value = trimmed
        .slice(separator + 1)
        .trim()
        .replace(/^['"]|['"]$/g, "");

      if (key && !(key in process.env)) {
        process.env[key] = value;
      }
    }
    logger.info({ envPath }, "Loaded environment variables from .env");
  } catch (err) {
    logger.warn({ err, envPath }, "Could not load .env file");
  }
}

async function startServer(): Promise<void> {
  // Diagnostic — log which provider keys are detected at startup
  const pixpayEnv = process.env["PIXPAY_ENV"] ?? "NON DÉFINI → appels PixPay bloqués ⚠️";
  logger.info(`[ENV CHECK] PIXPAY_ENV = ${pixpayEnv}`);
  const pixpayKeys = ["PIXPAY_API_KEY_XAF", "PIXPAY_API_KEY_XOF", "PIXPAY_API_KEY_CDF", "PIXPAY_API_KEY"];
  for (const k of pixpayKeys) {
    logger.info(`[ENV CHECK] ${k} = ${process.env[k] ? "SET ✓" : "NOT SET ✗"}`);
  }
  const mavianceEnv = process.env["MAVIANCE_ENV"] ?? "staging (défaut)";
  logger.info(`[ENV CHECK] MAVIANCE_ENV = ${mavianceEnv}`);
  logger.info(`[ENV CHECK] MAVIANCE_PUBLIC_KEY = ${process.env["MAVIANCE_PUBLIC_KEY"] ? "SET ✓" : "NOT SET ✗"}`);
  logger.info(`[ENV CHECK] MAVIANCE_SECRET     = ${process.env["MAVIANCE_SECRET"]     ? "SET ✓" : "NOT SET ✗"}`);
  logger.info(`[ENV CHECK] PAWAPAY_ENV = ${process.env["PAWAPAY_ENV"] ?? "sandbox (default)"}`);
  logger.info(`[ENV CHECK] PAWAPAY_API_TOKEN = ${process.env["PAWAPAY_API_TOKEN"] ? "SET ✓" : "NOT SET ✗"}`);
  const productionKey = process.env["IZIPAY_API_KEY"]?.trim() ?? "";
  const allowLiveInDevelopment = process.env.NODE_ENV !== "production"
    && process.env["IZIPAY_ALLOW_LIVE_IN_DEVELOPMENT"] === "true";
  const iziPayKey = process.env.NODE_ENV === "production"
    ? productionKey
    : process.env["IZIPAY_API_KEY_SANDBOX"]?.trim()
      || (productionKey.startsWith("sk_test_") ? productionKey : allowLiveInDevelopment ? productionKey : "");
  const iziPayMode = iziPayKey.startsWith("sk_test_") ? "sandbox" : iziPayKey.startsWith("sk_live_") ? "production" : "not configured";
  const liveKeyBlocked = process.env.NODE_ENV !== "production" && productionKey.startsWith("sk_live_");
  const modeLabel = allowLiveInDevelopment && iziPayMode === "production"
    ? "production enabled in development"
    : iziPayMode;
  logger.info(`[ENV CHECK] IZIPAY_API_KEY = ${iziPayMode === "not configured" ? (liveKeyBlocked ? "SANDBOX KEY REQUIRED — production key is blocked here" : "NOT SET ✗") : `SET ✓ (${modeLabel})`}`);
  logger.info(`[ENV CHECK] IZIPAY_WEBHOOK_SECRET = ${process.env["IZIPAY_WEBHOOK_SECRET"]?.trim() ? "SET ✓" : "NOT SET ✗"}`);

  try {
    await pool.query("SELECT 1");
    logger.info("Database connection check passed ✓");
    try {
      const routeResult = await pgQuery<{ active_count: number | string }>(
        "SELECT COUNT(*) AS active_count FROM pixpay_services WHERE active = TRUE",
      );
      const databaseDriver = process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase() === "mysql" ? "mysql" : "postgresql";
      const mysqlUrl = process.env.HOSTINGER_MYSQL_DATABASE_URL ? "configured" : "missing";
      const activePixPayServiceCount = Number(routeResult.rows[0]?.active_count ?? 0);
      logger.info(
        `PixPay production route configuration: driver=${databaseDriver}, mysqlUrl=${mysqlUrl}, activeRoutes=${activePixPayServiceCount}`,
      );
    } catch (routeError) {
      logger.warn(
        `PixPay production route configuration check failed: driver=${process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase() === "mysql" ? "mysql" : "postgresql"}, mysqlUrl=${process.env.HOSTINGER_MYSQL_DATABASE_URL ? "configured" : "missing"}, error=${routeError instanceof Error ? routeError.name : "UnknownError"}`,
      );
    }
  } catch (err) {
    const dbError = err && typeof err === "object"
      ? err as { name?: unknown; code?: unknown; errno?: unknown }
      : {};
    const databaseDriver = process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase() === "mysql"
      ? "mysql"
      : "postgresql";
    const errorName = typeof dbError.name === "string" && /^[A-Za-z][A-Za-z0-9]{0,40}$/.test(dbError.name)
      ? dbError.name
      : "UnknownError";
    const errorCode = typeof dbError.code === "string" && /^[A-Za-z0-9_:-]{1,64}$/.test(dbError.code)
      ? dbError.code
      : "unknown";
    const errorNumber = typeof dbError.errno === "number" && Number.isFinite(dbError.errno)
      ? String(dbError.errno)
      : "unknown";
    const mysqlUrl = process.env.HOSTINGER_MYSQL_DATABASE_URL ? "present" : "missing";
    logger.error(
      {
        databaseDriver,
        mysqlUrlConfigured: mysqlUrl === "present",
        errorName,
        errorCode,
        errorNumber,
      },
      `Database connection check FAILED — driver=${databaseDriver} code=${errorCode} errno=${errorNumber} mysql_url=${mysqlUrl}`,
    );
  }

  const server = app.listen(port, () => {
    logger.info({ port }, "Server listening");
    if (process.env.SKIP_EXPIRY_WORKER !== "true") {
      startExpiryWorker();
    }
  });

  server.on("error", (err) => {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  });
}

loadDotEnv();
const pixPayEnvironmentSource = initializePixPayEnvironment(process.env);
logger.info({ source: pixPayEnvironmentSource }, "PixPay environment resolved");
if (pixPayEnvironmentSource === "hostinger-production-fallback") {
  logger.warn(
    "PIXPAY_ENV was missing; enabled PixPay production from the verified YookPay Hostinger configuration.",
  );
}
void startServer();
