import { Router } from "express";
import { affectedRows } from "../lib/dbResult";
import { db, insertIfAbsent, pool, pgQuery, migratePostgresToHostinger, refreshPostgresToHostinger } from "@workspace/db";
import { authSessionsTable, usersTable, walletsTable, transactionsTable, kycDocumentsTable, kycProfilesTable, userFeesTable, platformConfigTable, conversionFeeRulesTable } from "@workspace/db/schema";
import { eq, desc, sql, and, count, gte, inArray } from "drizzle-orm";
import { authMiddleware, type AuthRequest } from "../middlewares/authMiddleware";
import { adminMiddleware } from "../middlewares/adminMiddleware";
import { adminAuditMiddleware } from "../middlewares/adminAuditMiddleware";
import {
  ADMIN_PANEL_ACCESS_IDLE_TTL_SECONDS,
  ADMIN_PANEL_ACCESS_TOKEN_HEADER,
  adminPanelAccessMiddleware,
  issueAdminPanelAccessToken,
  revokeAdminPanelAccessToken,
} from "../middlewares/adminPanelAccess";
import {
  ADMIN_ACTION_PIN_LOCKOUT_MS,
  adminActionPinMiddleware,
  isAdminActionPinConfigured,
  issueAdminActionToken,
} from "../middlewares/adminActionPin";
import {
  describeAdminActionPinLockoutFailure,
  verifyAndRecordAdminActionPinAttempt,
} from "../lib/adminActionPinLockout";
import { z } from "zod";
import { CONVERSION_FEE_RULES, getAdminConversionFeeRules } from "../lib/conversionFeeRules";
import {
  getTransactionMinimums,
  transactionMinimumConfigKey,
} from "../lib/transactionMinimums";
import { FEE_TABLE, CURRENCY_MAP, type Country, type Operator } from "../services/feeService";
import { getServiceList, getPayItems } from "../lib/maviance";
import { getDefaultMargin, invalidateMarginCache } from "../lib/marginCache";
import {
  getAllUsdtRates,
  setUsdtRate,
  USDT_PAIRS,
  getEffectiveRate,
  getExchangeFeeRate,
  getMinimumExchangeXaf,
  EXCHANGE_MINIMUM_XAF_KEY,
} from "../lib/adminRates";
import { convertCurrencyIfAvailable } from "../lib/fxRates";
import { getActiveConfiguration, getWalletBalances } from "../lib/pawapay";
import { createAdminNotification, createNotification } from "../lib/notify";
import {
  createTelegramAdminPairing,
  getTelegramAdminStatus,
  TelegramBotSetupError,
  unlinkTelegramAdmin,
} from "../lib/telegramBot";
import { settleProviderTransaction } from "../lib/walletSettlement";
import { extractMerchantSiteReference, isApiPaymentMetadata } from "../lib/publicTransactionMetadata";
import { getNotificationUrl } from "../lib/webhookDispatch";
import {
  areAllRequiredDocumentsRejected,
  missingRequiredDocumentTypes,
  shouldPreserveApprovedKybStatus,
} from "../lib/kycReview";
import {
  ACCOUNTPE_CATALOG_COUNTRY_CODES,
  ACCOUNTPE_VERIFIED_CATALOG,
  AccountPeError,
  getAccountPeMethod,
  getAccountPePaymentMethods,
  normalizeAccountPeMethodName,
  isAccountPeConfigured,
  isAccountPePayinConfigured,
  isAccountPePayoutConfigured,
} from "../lib/accountpe";
import { getPaydunyaChannel, isPaydunyaConfigured, isPaydunyaSoftPayConfigured } from "../lib/paydunya";
import {
  getMeSombAvailableCountries,
  getMeSombService,
  getMeSombServiceForRoute,
  isMeSombConfigured,
} from "../lib/mesomb";
import {
  getAfribapayRoute,
  getAfribapayRouteCatalog,
  isAfribapayConfigured,
} from "../lib/afribapay";
import {
  getPixPayDocumentedServiceId,
  isPixPayDocumentedRouteImplemented,
  PIXPAY_DOCUMENTED_CATALOG,
} from "../lib/pixpay-catalog";
import adminUserDeletionRouter from "./admin-user-deletion";
import {
  fromKycR2StorageReference,
  getKycR2Object,
  KYC_DOCUMENT_MIME_TYPES,
  parseLegacyKycDataUrl,
} from "../lib/kycR2Storage";
import {
  getAvailableManualPayoutProviders,
  getManualPayoutAttempts,
  ManualPayoutRetryError,
  retryManualWithdrawal,
  type ManualPayoutProvider,
} from "../lib/manualPayoutRetry";
import { isSafeSupportLink } from "../lib/supportLinks";
import {
  approveExchangeBodySchema,
  positiveAdminIdSchema,
  rejectExchangeBodySchema,
} from "../lib/adminInputSchemas";
import { safeHttpsLinkForDisplay } from "../lib/safeExternalUrl";
import {
  getGlobalOperatorFeeBreakdown,
  resolveProviderFeeRate,
} from "../lib/globalOperatorFees";
import { resolvePaymentProvider } from "../lib/merchantApiContract";
import { parseUserOperatorMargin, resolveUserOperatorMargin } from "../lib/userOperatorMargins";

const router = Router();
const REQUIRED_KYC_DOCUMENTS = ["ID_FRONT", "ID_BACK", "SELFIE"] as const;
const REQUIRED_KYB_DOCUMENTS = [
  "KYB_STATUTS",
  "KYB_RCCM",
  "KYB_NIU",
  "KYB_PLAN_LOC",
  "KYB_CONTRACT",
  "KYB_DECLARATION",
  "KYB_CREATION_CERTIFICATE",
] as const;
const ACCOUNT_OPERATOR_PROVIDERS = [
  "PIXPAY",
  "MAVIANCE",
  "PAWAPAY",
  "ACCOUNTPE",
  "PAYDUNYA",
  "MESOMB",
  "AFRIBAPAY",
] as const;
type AccountOperatorProvider = typeof ACCOUNT_OPERATOR_PROVIDERS[number];

async function getMissingRequiredDocuments(userId: number, requiredTypes: readonly string[]) {
  const documents = await db
    .select({ type: kycDocumentsTable.type })
    .from(kycDocumentsTable)
    .where(and(
      eq(kycDocumentsTable.userId, userId),
      inArray(kycDocumentsTable.type, [...requiredTypes]),
    ));
  return missingRequiredDocumentTypes(documents, requiredTypes);
}

router.use(authMiddleware);
router.use(adminMiddleware);
router.use(adminAuditMiddleware);

router.post("/action-pin/verify", async (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  const body = z.object({
    pin: z.string().regex(/^\d{4}$/),
    method: z.enum(["POST", "PUT", "PATCH", "DELETE"]),
    path: z.string().min(1).max(300).refine((path) =>
      path.startsWith("/api/admin/") &&
      path !== "/api/admin/action-pin/verify" &&
      !path.includes("?") &&
      !path.includes("#") &&
      !path.includes("\\"),
    ),
  }).safeParse(req.body);

  if (!body.success) {
    res.status(400).json({
      error: "InvalidAdminActionPinRequest",
      message: "Les informations de confirmation de l’action sont invalides.",
    });
    return;
  }
  if (!isAdminActionPinConfigured()) {
    res.status(503).json({
      error: "AdminActionPinNotConfigured",
      code: "ADMIN_ACTION_PIN_NOT_CONFIGURED",
      message: "Le code de validation des actions admin n’est pas configuré sur le serveur.",
    });
    return;
  }
  let pinAttempt: Awaited<ReturnType<typeof verifyAndRecordAdminActionPinAttempt>>;
  try {
    pinAttempt = await verifyAndRecordAdminActionPinAttempt(body.data.pin);
  } catch (err) {
    req.log?.error(
      { adminId: req.userId },
      `Administrator action PIN lockout check failed; ${describeAdminActionPinLockoutFailure(err)}`,
    );
    res.status(503).json({
      error: "AdminActionPinLockoutUnavailable",
      code: "ADMIN_ACTION_PIN_LOCKOUT_UNAVAILABLE",
      message: "La protection anti-tentatives est indisponible. Aucune action n’a été autorisée.",
    });
    return;
  }

  if (pinAttempt.status === "locked") {
    res.setHeader("Retry-After", String(pinAttempt.retryAfterSeconds));
    const minutes = Math.max(1, Math.ceil(pinAttempt.retryAfterSeconds / 60));
    res.status(429).json({
      error: "TooManyRequests",
      code: "ADMIN_ACTION_PIN_RATE_LIMITED",
      retryAfterSeconds: pinAttempt.retryAfterSeconds,
      message: `Trois codes incorrects ont bloqué les validations. Réessayez dans ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    });
    return;
  }

  if (pinAttempt.status === "invalid") {
    res.status(401).json({
      error: "InvalidAdminActionPin",
      code: "ADMIN_ACTION_PIN_INVALID",
      attemptsRemaining: pinAttempt.attemptsRemaining,
      message: `Code administrateur incorrect. Il reste ${pinAttempt.attemptsRemaining} tentative${pinAttempt.attemptsRemaining === 1 ? "" : "s"} avant le blocage de ${Math.ceil(ADMIN_ACTION_PIN_LOCKOUT_MS / 60_000)} minutes.`,
    });
    return;
  }

  res.json({
    actionToken: issueAdminActionToken({
      adminId: req.userId!,
      sessionId: req.sessionId!,
      method: body.data.method,
      path: body.data.path,
    }),
    expiresInSeconds: 90,
  });
});

router.post("/access-pin/verify", async (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  const body = z.object({
    pin: z.string().regex(/^\d{4}$/),
  }).safeParse(req.body);

  if (!body.success) {
    res.status(400).json({
      error: "InvalidAdminPanelPinRequest",
      message: "Le code PIN doit contenir 4 chiffres.",
    });
    return;
  }
  if (!isAdminActionPinConfigured()) {
    res.status(503).json({
      error: "AdminActionPinNotConfigured",
      code: "ADMIN_ACTION_PIN_NOT_CONFIGURED",
      message: "Le code administrateur n’est pas configuré sur le serveur.",
    });
    return;
  }

  let pinAttempt: Awaited<ReturnType<typeof verifyAndRecordAdminActionPinAttempt>>;
  try {
    pinAttempt = await verifyAndRecordAdminActionPinAttempt(body.data.pin);
  } catch (err) {
    req.log?.error(
      { adminId: req.userId },
      `Administrator panel PIN lockout check failed; ${describeAdminActionPinLockoutFailure(err)}`,
    );
    res.status(503).json({
      error: "AdminActionPinLockoutUnavailable",
      code: "ADMIN_ACTION_PIN_LOCKOUT_UNAVAILABLE",
      message: "La protection anti-tentatives est indisponible. Aucun accès n’a été autorisé.",
    });
    return;
  }

  if (pinAttempt.status === "locked") {
    res.setHeader("Retry-After", String(pinAttempt.retryAfterSeconds));
    const minutes = Math.max(1, Math.ceil(pinAttempt.retryAfterSeconds / 60));
    res.status(429).json({
      error: "TooManyRequests",
      code: "ADMIN_ACTION_PIN_RATE_LIMITED",
      retryAfterSeconds: pinAttempt.retryAfterSeconds,
      message: `Trois codes incorrects ont bloqué les validations. Réessayez dans ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    });
    return;
  }

  if (pinAttempt.status === "invalid") {
    res.status(401).json({
      error: "InvalidAdminActionPin",
      code: "ADMIN_ACTION_PIN_INVALID",
      attemptsRemaining: pinAttempt.attemptsRemaining,
      message: `Code administrateur incorrect. Il reste ${pinAttempt.attemptsRemaining} tentative${pinAttempt.attemptsRemaining === 1 ? "" : "s"} avant le blocage de ${Math.ceil(ADMIN_ACTION_PIN_LOCKOUT_MS / 60_000)} minutes.`,
    });
    return;
  }

  res.json({
    accessToken: issueAdminPanelAccessToken(req.userId!, req.sessionId!),
    expiresInSeconds: ADMIN_PANEL_ACCESS_IDLE_TTL_SECONDS,
  });
});

router.post("/access-pin/revoke", (req: AuthRequest, res) => {
  revokeAdminPanelAccessToken(
    req.get(ADMIN_PANEL_ACCESS_TOKEN_HEADER) ?? "",
    req.userId!,
    req.sessionId!,
  );
  res.status(204).end();
});

router.use(adminPanelAccessMiddleware);
router.get("/panel-access/check", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ access: true });
});

router.use(adminActionPinMiddleware);
router.use(adminUserDeletionRouter);

router.get("/telegram/status", async (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    res.json(await getTelegramAdminStatus(req.userId!));
  } catch (err) {
    req.log.error(
      { errorName: err instanceof Error ? err.name : "UnknownError" },
      "Admin Telegram status error",
    );
    res.status(500).json({
      error: "InternalError",
      message: "Impossible de charger l’état du bot Telegram.",
    });
  }
});

router.post("/telegram/pair", async (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const pairing = await createTelegramAdminPairing(req.userId!);
    req.log.info(
      { adminId: req.userId, botUsername: pairing.botUsername },
      "Admin Telegram pairing link created",
    );
    res.json(pairing);
  } catch (err) {
    if (err instanceof TelegramBotSetupError) {
      res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
      });
      return;
    }
    req.log.error(
      { errorName: err instanceof Error ? err.name : "UnknownError" },
      "Admin Telegram pairing setup error",
    );
    res.status(500).json({
      error: "InternalError",
      message: "Impossible de préparer la connexion Telegram.",
    });
  }
});

router.delete("/telegram/pair", async (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    await unlinkTelegramAdmin(req.userId!);
    req.log.info({ adminId: req.userId }, "Admin Telegram bot disconnected");
    res.json({ connected: false });
  } catch (err) {
    if (err instanceof TelegramBotSetupError) {
      res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
      });
      return;
    }
    req.log.error(
      { errorName: err instanceof Error ? err.name : "UnknownError" },
      "Admin Telegram disconnect error",
    );
    res.status(500).json({
      error: "InternalError",
      message: "Impossible de déconnecter le bot Telegram.",
    });
  }
});

router.post("/database/hostinger/migrate", async (req: AuthRequest, res) => {
  if (process.env.REPLIT_DEPLOYMENT !== "1") {
    res.status(404).json({ error: "NotFound", message: "Migration disponible uniquement sur l’application publiée." });
    return;
  }
  const confirmation = z.object({
    confirmation: z.literal("COPY_PRODUCTION_TO_HOSTINGER"),
  }).strict().safeParse(req.body);
  if (!confirmation.success) {
    res.status(400).json({ error: "ConfirmationRequired", message: "Confirmation de migration manquante." });
    return;
  }

  try {
    const report = await migratePostgresToHostinger();
    req.log.info(
      { adminId: req.userId, totalRows: report.totalRows, tables: Object.keys(report.tableCounts).length },
      "Production PostgreSQL data copied to Hostinger MySQL",
    );
    res.json({ migrated: true, ...report });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code)
      : "MIGRATION_FAILED";
    req.log.error({ adminId: req.userId, code }, "Production database migration failed");
    const status = code === "TARGET_NOT_EMPTY" ? 409 : code === "PRODUCTION_DEPLOYMENT_REQUIRED" ? 404 : 500;
    res.status(status).json({
      migrated: false,
      error: code,
      message: code === "TARGET_NOT_EMPTY"
        ? "La base Hostinger n’est pas vide ; aucune donnée n’a été modifiée."
        : "La copie des données a échoué et la transaction a été annulée.",
    });
  }
});

router.post("/database/hostinger/refresh", async (req: AuthRequest, res) => {
  if (process.env.REPLIT_DEPLOYMENT !== "1") {
    res.status(404).json({ error: "NotFound", message: "Synchronisation disponible uniquement sur l’application publiée." });
    return;
  }
  const confirmation = z.object({
    confirmation: z.literal("REPLACE_HOSTINGER_FROM_PRODUCTION"),
  }).strict().safeParse(req.body);
  if (!confirmation.success) {
    res.status(400).json({ error: "ConfirmationRequired", message: "Confirmation du remplacement manquante." });
    return;
  }

  try {
    const report = await refreshPostgresToHostinger();
    req.log.info(
      { adminId: req.userId, totalRows: report.totalRows, tables: Object.keys(report.tableCounts).length },
      "Production PostgreSQL data refreshed in Hostinger MySQL",
    );
    res.json({ refreshed: true, ...report });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code)
      : "REFRESH_FAILED";
    req.log.error({ adminId: req.userId, code }, "Production-to-Hostinger synchronization failed");

    const conflictCodes = new Set([
      "TARGET_EMPTY",
      "TARGET_SCHEMA_MISMATCH",
      "TARGET_ENGINE_NOT_TRANSACTIONAL",
      "TARGET_KYC_COLUMN_UNSAFE",
      "MAINTENANCE_REQUIRED",
      "PENDING_TRANSACTIONS",
      "SOURCE_IS_NOT_POSTGRES",
    ]);
    const status = code === "PRODUCTION_DEPLOYMENT_REQUIRED"
      ? 404
      : conflictCodes.has(code)
        ? 409
        : 500;
    const messages: Record<string, string> = {
      TARGET_EMPTY: "La base Hostinger est vide. Effectuez d’abord la copie initiale.",
      TARGET_SCHEMA_MISMATCH: "Le schéma Hostinger ne correspond pas aux 22 tables attendues ; aucune donnée n’a été modifiée.",
      TARGET_ENGINE_NOT_TRANSACTIONAL: "Les tables Hostinger doivent utiliser InnoDB pour garantir l’annulation en cas d’échec.",
      TARGET_KYC_COLUMN_UNSAFE: "Le champ des documents KYC doit être en LONGTEXT avant la synchronisation.",
      MAINTENANCE_REQUIRED: "Activez le mode maintenance avant la synchronisation finale.",
      PENDING_TRANSACTIONS: "Terminez les transactions en attente avant la synchronisation finale.",
      SOURCE_IS_NOT_POSTGRES: "La source active n’est plus PostgreSQL ; cette action n’est plus disponible.",
      TARGET_NOT_EMPTY: "La copie Hostinger n’a pas pu être remplacée.",
    };
    res.status(status).json({
      refreshed: false,
      error: code,
      message: messages[code] ?? "La synchronisation a échoué et la transaction a été annulée.",
    });
  }
});

router.get("/maintenance", async (_req, res) => {
  try {
    const [setting] = await db
      .select({ value: platformConfigTable.value })
      .from(platformConfigTable)
      .where(eq(platformConfigTable.key, "maintenance_mode"))
      .limit(1);
    res.json({ enabled: setting?.value === "true" });
  } catch {
    res.status(500).json({ error: "InternalError", message: "Impossible de charger le mode maintenance." });
  }
});

router.put("/maintenance", async (req: AuthRequest, res) => {
  const parse = z.object({ enabled: z.boolean() }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "État de maintenance invalide." });
    return;
  }

  try {
    await db.execute(sql`
      INSERT INTO platform_config ("key", value, updated_at)
      VALUES ('maintenance_mode', ${String(parse.data.enabled)}, NOW())
      ON CONFLICT ("key") DO UPDATE
      SET value = EXCLUDED.value, updated_at = NOW()
    `);
    req.log.info({ adminId: req.userId, enabled: parse.data.enabled }, "Maintenance mode updated");
    res.json({ enabled: parse.data.enabled });
  } catch (error) {
    req.log.error({ error }, "Admin maintenance mode update failed");
    res.status(500).json({ error: "InternalError", message: "Impossible d’enregistrer le mode maintenance." });
  }
});

// Default rates (must mirror feeService.ts)
const DEFAULT_RATES: Record<string, number> = {
  DEPOSIT: 0.018,
  WITHDRAWAL: 0.023,
  TRANSFER: 0.019,
};
const GLOBAL_COUNTRY = "ZZ";
const GLOBAL_OPERATOR = "GLOBAL";

async function getXafConversionRates(currencies: string[]): Promise<Record<string, number | null>> {
  const normalizedCurrencies = [...new Set(currencies.map((currency) => currency.toUpperCase()))];
  const usdtRates = normalizedCurrencies.includes("USDT") ? await getAllUsdtRates() : {};
  const rates: Record<string, number | null> = {};

  for (const currency of normalizedCurrencies) {
    if (currency === "XAF" || currency === "XOF") {
      rates[currency] = 1;
    } else if (currency === "USDT") {
      const configuredRate = Number(usdtRates.USDT_XAF) > 0
        ? Number(usdtRates.USDT_XAF)
        : Number(usdtRates.USDT_XOF) > 0
          ? Number(usdtRates.USDT_XOF)
          : null;
      rates[currency] = configuredRate ?? await convertCurrencyIfAvailable(1, currency, "XAF");
    } else {
      rates[currency] = await convertCurrencyIfAvailable(1, currency, "XAF");
    }
  }

  return rates;
}

function sumInXaf(
  entries: Array<{ currency: string; amount: string | number }>,
  rates: Record<string, number | null>,
): number | null {
  let total = 0;
  for (const entry of entries) {
    const amount = Number(entry.amount);
    if (!Number.isFinite(amount)) return null;
    if (amount === 0) continue;
    const rate = rates[entry.currency.toUpperCase()];
    if (rate == null) return null;
    total += amount * rate;
  }
  return total;
}

// GET /admin/stats — dashboard stats
router.get("/stats", async (req: AuthRequest, res) => {
  try {
    const [
      [{ totalUsers }],
      [{ pendingKyc }],
      [{ totalTx }],
      [{ customFees }],
      [{ totalVolume, totalMargin, totalFees, depositMargin, withdrawalMargin, successTx }],
      [{ verifiedUsers }],
      kycProfileStats,
      txByCurrency,
      walletBalances,
      pendingByCurrency,
    ] = await Promise.all([
      db.select({ totalUsers: sql<number>`count(*)` }).from(usersTable),
      db.select({ pendingKyc: sql<number>`count(*)` }).from(kycDocumentsTable).where(eq(kycDocumentsTable.status, "PENDING")),
      db.select({ totalTx: sql<number>`count(*)` }).from(transactionsTable),
      db.select({ customFees: sql<number>`count(distinct user_id)` }).from(userFeesTable),
      db.select({
        totalVolume:      sql<string>`coalesce(sum(CAST(amount AS DECIMAL(30,10))), 0)`,
        totalMargin:      sql<string>`coalesce(sum(CAST(yookpay_margin AS DECIMAL(30,10))), 0)`,
        totalFees:        sql<string>`coalesce(sum(CAST(fee AS DECIMAL(30,10))), 0)`,
        depositMargin:    sql<string>`coalesce(sum(CASE WHEN type='DEPOSIT'    THEN CAST(yookpay_margin AS DECIMAL(30,10)) ELSE 0 END), 0)`,
        withdrawalMargin: sql<string>`coalesce(sum(CASE WHEN type='WITHDRAWAL' THEN CAST(yookpay_margin AS DECIMAL(30,10)) ELSE 0 END), 0)`,
        successTx:        sql<number>`count(*)`,
      }).from(transactionsTable).where(eq(transactionsTable.status, "SUCCESS")),
      db.select({ verifiedUsers: sql<number>`count(distinct user_id)` }).from(kycDocumentsTable).where(eq(kycDocumentsTable.status, "VERIFIED")),
      db.execute<{ pending_kyc: number; pending_kyb: number; verified_kyc: number; verified_kyb: number }>(sql`
        SELECT
          SUM(CASE WHEN kyc_status = 'PENDING' THEN 1 ELSE 0 END)                    AS pending_kyc,
          SUM(CASE WHEN kyb_status = 'PENDING' THEN 1 ELSE 0 END)                    AS pending_kyb,
          SUM(CASE WHEN kyc_status IN ('VERIFIED','APPROVED') THEN 1 ELSE 0 END)     AS verified_kyc,
          SUM(CASE WHEN kyb_status IN ('VERIFIED','APPROVED') THEN 1 ELSE 0 END)     AS verified_kyb
        FROM kyc_profiles
      `),
      db.select({
        currency:         transactionsTable.currency,
        volume:           sql<string>`coalesce(sum(CAST(amount AS DECIMAL(30,10))), 0)`,
        margin:           sql<string>`coalesce(sum(CAST(yookpay_margin AS DECIMAL(30,10))), 0)`,
        fees:             sql<string>`coalesce(sum(CAST(fee AS DECIMAL(30,10))), 0)`,
        depositMargin:    sql<string>`coalesce(sum(CASE WHEN type='DEPOSIT'    THEN CAST(yookpay_margin AS DECIMAL(30,10)) ELSE 0 END), 0)`,
        withdrawalMargin: sql<string>`coalesce(sum(CASE WHEN type='WITHDRAWAL' THEN CAST(yookpay_margin AS DECIMAL(30,10)) ELSE 0 END), 0)`,
        count:            sql<number>`count(*)`,
      }).from(transactionsTable).where(eq(transactionsTable.status, "SUCCESS")).groupBy(transactionsTable.currency),
      db.select({
        currency: walletsTable.currency,
        balance: walletsTable.balance,
      }).from(walletsTable),
      db.select({
        currency: transactionsTable.currency,
        amount: sql<string>`coalesce(sum(CAST(amount AS DECIMAL(30,10))), 0)`,
        count: count(),
      }).from(transactionsTable)
        .where(eq(transactionsTable.status, "PENDING"))
        .groupBy(transactionsTable.currency),
    ]);

    const kp = kycProfileStats.rows[0] ?? { pending_kyc: 0, pending_kyb: 0, verified_kyc: 0, verified_kyb: 0 };
    const xafCurrencies = [
      ...walletBalances.filter((wallet) => Number(wallet.balance) !== 0).map((wallet) => wallet.currency),
      ...pendingByCurrency.filter((row) => Number(row.amount) !== 0).map((row) => row.currency),
    ];
    const xafRates = await getXafConversionRates(xafCurrencies);
    const totalWalletBalanceXaf = sumInXaf(
      walletBalances.map((wallet) => ({ currency: wallet.currency, amount: wallet.balance })),
      xafRates,
    );
    const pendingTransactionsXaf = sumInXaf(
      pendingByCurrency.map((row) => ({ currency: row.currency, amount: row.amount })),
      xafRates,
    );

    res.json({
      totalUsers,
      pendingKyc,
      totalTx,
      customFees,
      successTx,
      totalVolume: parseFloat(totalVolume),
      totalMargin: parseFloat(totalMargin),
      totalFees: parseFloat(totalFees),
      depositMargin: parseFloat(depositMargin),
      withdrawalMargin: parseFloat(withdrawalMargin),
      verifiedUsers,
      pendingKycProfiles:  Number(kp.pending_kyc),
      pendingKybProfiles:  Number(kp.pending_kyb),
      verifiedKycProfiles: Number(kp.verified_kyc),
      verifiedKybProfiles: Number(kp.verified_kyb),
      totalWalletBalanceXaf,
      totalWalletBalanceXafEstimated: walletBalances.some((wallet) =>
        Number(wallet.balance) !== 0 && !["XAF", "XOF"].includes(wallet.currency.toUpperCase()),
      ),
      pendingTransactionsXaf,
      pendingTransactionsXafEstimated: pendingByCurrency.some((row) =>
        Number(row.amount) !== 0 && !["XAF", "XOF"].includes(row.currency.toUpperCase()),
      ),
      pendingTransactionCount: pendingByCurrency.reduce((total, row) => total + row.count, 0),
      byCurrency: txByCurrency.map((r) => ({
        currency: r.currency,
        volume: parseFloat(r.volume),
        margin: parseFloat(r.margin),
        fees: parseFloat(r.fees),
        depositMargin: parseFloat(r.depositMargin),
        withdrawalMargin: parseFloat(r.withdrawalMargin),
        count: r.count,
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Admin stats error");
    res.status(500).json({ error: "InternalError", message: "Failed to fetch stats" });
  }
});

// GET /admin/users — list all users with wallet balances and effective rates
router.get("/users", async (req: AuthRequest, res) => {
  try {
    const users = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        phone: usersTable.phone,
        country: usersTable.country,
        role: usersTable.role,
        status: sql<string>`coalesce(users.status, 'ACTIVE')`,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .orderBy(desc(usersTable.createdAt));

    const wallets = await db.select().from(walletsTable);
    const walletMap: Record<number, typeof wallets> = {};
    for (const w of wallets) {
      if (!walletMap[w.userId]) walletMap[w.userId] = [];
      walletMap[w.userId].push(w);
    }

    const currenciesWithBalance = [...new Set(wallets
      .filter((w) => Number(w.balance) !== 0)
      .map((w) => w.currency.toUpperCase()))];
    const conversionRateToXaf = await getXafConversionRates(currenciesWithBalance);

    const kycCounts = await db
      .select({ userId: kycDocumentsTable.userId, status: kycDocumentsTable.status, count: sql<number>`count(*)` })
      .from(kycDocumentsTable)
      .groupBy(kycDocumentsTable.userId, kycDocumentsTable.status);
    const kycMap: Record<number, Record<string, number>> = {};
    for (const k of kycCounts) {
      if (!kycMap[k.userId]) kycMap[k.userId] = {};
      kycMap[k.userId][k.status] = k.count;
    }

    const kycProfileResult = await pgQuery<{
      user_id: number | string;
      kyc_status: string | null;
      kyb_status: string | null;
    }>(`SELECT user_id, kyc_status, kyb_status FROM kyc_profiles`);
    const verificationMap = new Map(
      kycProfileResult.rows.map((profile) => [Number(profile.user_id), profile]),
    );

    // Fetch all global fee overrides
    const globalFees = await db
      .select()
      .from(userFeesTable)
      .where(and(eq(userFeesTable.country, GLOBAL_COUNTRY), eq(userFeesTable.operator, GLOBAL_OPERATOR)));
    const feeMap: Record<number, Record<string, number>> = {};
    for (const f of globalFees) {
      if (!feeMap[f.userId]) feeMap[f.userId] = {};
      feeMap[f.userId][f.transactionType] = parseFloat(f.rate);
    }

    res.json({
      users: users.map((u) => {
        const userFees = feeMap[u.id] ?? {};
        const userWallets = walletMap[u.id] ?? [];
        let totalBalanceXaf: number | null = 0;
        for (const wallet of userWallets) {
          const amount = Number(wallet.balance);
          if (!Number.isFinite(amount)) {
            totalBalanceXaf = null;
            break;
          }
          if (amount === 0) continue;
          const rate = conversionRateToXaf[wallet.currency.toUpperCase()];
          if (rate == null) {
            totalBalanceXaf = null;
            break;
          }
          totalBalanceXaf += amount * rate;
        }

        return {
          ...u,
          wallets: userWallets,
          totalBalanceXaf,
          totalBalanceXafEstimated: userWallets.some((wallet) =>
            Number(wallet.balance) !== 0 && !["XAF", "XOF"].includes(wallet.currency.toUpperCase()),
          ),
          kycStatus: (() => {
            const profileStatus = verificationMap.get(u.id)?.kyc_status;
            if (profileStatus && !["NONE", "NOT_STARTED"].includes(profileStatus)) return profileStatus;
            const counts = kycMap[u.id] ?? {};
            return (counts.PENDING ?? 0) > 0 ? "PENDING" :
              (counts.REJECTED ?? 0) > 0 ? "REJECTED" :
              (counts.VERIFIED ?? 0) > 0 ? "VERIFIED" :
              "NOT_STARTED";
          })(),
          kybStatus: verificationMap.get(u.id)?.kyb_status ?? "NOT_STARTED",
          effectiveRates: {
            DEPOSIT: userFees.DEPOSIT ?? DEFAULT_RATES.DEPOSIT,
            WITHDRAWAL: userFees.WITHDRAWAL ?? DEFAULT_RATES.WITHDRAWAL,
            TRANSFER: userFees.TRANSFER ?? DEFAULT_RATES.TRANSFER,
          },
          hasCustomFees: Object.keys(userFees).length > 0,
        };
      }),
    });
  } catch (err) {
    req.log.error({ err }, "Admin list users error");
    res.status(500).json({ error: "InternalError", message: "Failed to list users" });
  }
});

// GET /admin/users/:id — user detail with fee overrides and KYC docs
router.get("/users/:id", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) {
      res.status(404).json({ error: "NotFound", message: "Utilisateur introuvable" });
      return;
    }

    const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
    const fees = await db.select().from(userFeesTable).where(eq(userFeesTable.userId, userId));
    const kycDocs = await db
      .select({ id: kycDocumentsTable.id, type: kycDocumentsTable.type, status: kycDocumentsTable.status, fileName: kycDocumentsTable.fileName, notes: kycDocumentsTable.notes, createdAt: kycDocumentsTable.createdAt, updatedAt: kycDocumentsTable.updatedAt })
      .from(kycDocumentsTable)
      .where(eq(kycDocumentsTable.userId, userId));
    const recentTx = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.userId, userId))
      .orderBy(desc(transactionsTable.createdAt))
      .limit(10);

    // Build override maps
    const globalFees = fees.filter((f) => f.country === GLOBAL_COUNTRY && f.operator === GLOBAL_OPERATOR);
    const specificFees = fees.filter((f) => !(f.country === GLOBAL_COUNTRY && f.operator === GLOBAL_OPERATOR));

    // Global rate per transaction type
    const globalRateMap: Record<string, { rate: number; feeId: number }> = {};
    for (const f of globalFees) {
      globalRateMap[f.transactionType] = { rate: parseFloat(f.rate), feeId: f.id };
    }

    // Specific override map: "country:operator:type" → override
    const specificMap: Record<string, { rate: number; minFee: number; maxFee: number | null; feeId: number }> = {};
    for (const f of specificFees) {
      specificMap[`${f.country}:${f.operator}:${f.transactionType}`] = {
        rate: parseFloat(f.rate),
        minFee: f.minFee,
        maxFee: f.maxFee ?? null,
        feeId: f.id,
      };
    }

    // Effective global rates (3 types) for quick display
    const effectiveRates = (["DEPOSIT", "WITHDRAWAL", "TRANSFER"] as const).map((type) => {
      const g = globalRateMap[type];
      return {
        transactionType: type,
        rate: g ? g.rate : DEFAULT_RATES[type],
        isCustom: !!g,
        feeId: g?.feeId ?? null,
      };
    });

    // The visible/admin-editable route set follows Afribapay's current catalog.
    const fullFeeTable: Record<string, {
      currency: string;
      operators: Array<{
        name: string;
        deposit:    { rate: number; isCustom: boolean; source: string; feeId: number | null };
        withdrawal: { rate: number; isCustom: boolean; source: string; feeId: number | null };
        transfer:   { rate: number; isCustom: boolean; source: string; feeId: number | null };
      }>;
    }> = {};

    let feeCatalogAvailable = true;
    try {
      const afribaCatalog = await getCurrentAfribapayRouteCatalog();
      const afribaRouteKeys = new Set(
        afribaCatalog.map((route) => `${route.country}:${route.operator}`),
      );
      for (const [country, table] of Object.entries(FEE_TABLE)) {
        const operators = [];
        for (const [operator] of Object.entries(table)) {
          if (!afribaRouteKeys.has(`${country.toUpperCase()}:${operator.toUpperCase()}`)) continue;
          const resolve = (type: "DEPOSIT" | "WITHDRAWAL" | "TRANSFER") => {
            const specificKey = `${country}:${operator}:${type}`;
            if (specificMap[specificKey]) {
              return { rate: specificMap[specificKey].rate, isCustom: true, source: "specific", feeId: specificMap[specificKey].feeId };
            }
            if (globalRateMap[type]) {
              return { rate: globalRateMap[type].rate, isCustom: true, source: "global", feeId: null };
            }
            return { rate: DEFAULT_RATES[type], isCustom: false, source: "default", feeId: null };
          };
          operators.push({
            name: operator,
            deposit:    resolve("DEPOSIT"),
            withdrawal: resolve("WITHDRAWAL"),
            transfer:   resolve("TRANSFER"),
          });
        }
        fullFeeTable[country] = {
          currency: CURRENCY_MAP[country as keyof typeof CURRENCY_MAP],
          operators,
        };
      }
    } catch (err) {
      feeCatalogAvailable = false;
      req.log.error({ err, userId }, "Admin fee catalog unavailable while loading user detail");
    }

    // Fetch KYC profile status
    const kycProfile = await pgQuery<{ kyc_status: string | null; kyb_status: string | null }>(
      `SELECT kyc_status, kyb_status FROM kyc_profiles WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    const kycRow = kycProfile.rows[0];

    res.json({
      user: { id: user.id, email: user.email, name: user.name, phone: user.phone, country: user.country, role: user.role, status: (user as any).status ?? "ACTIVE", createdAt: user.createdAt },
      wallets,
      effectiveRates,
      fullFeeTable,
      fees: specificFees,
      kycDocuments: kycDocs,
      recentTransactions: recentTx,
      kycStatus: kycRow?.kyc_status ?? "NOT_STARTED",
      kybStatus: kycRow?.kyb_status ?? "NOT_STARTED",
      feeCatalogAvailable,
    });
  } catch (err) {
    req.log.error({ err }, "Admin get user error");
    res.status(500).json({ error: "InternalError", message: "Failed to fetch user" });
  }
});

// PUT /admin/users/:id/global-fees — set global rate override (all countries/operators)
router.put("/users/:id/global-fees", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }

  const schema = z.object({
    transactionType: z.enum(["DEPOSIT", "WITHDRAWAL", "TRANSFER"]),
    rate: z.number().min(0).max(100),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Données invalides" });
    return;
  }

  const { transactionType, rate } = parse.data;
  const rateDecimal = rate / 100;

  try {
    const existing = await db
      .select({ id: userFeesTable.id })
      .from(userFeesTable)
      .where(and(
        eq(userFeesTable.userId, userId),
        eq(userFeesTable.country, GLOBAL_COUNTRY),
        eq(userFeesTable.operator, GLOBAL_OPERATOR),
        eq(userFeesTable.transactionType, transactionType),
      ))
      .limit(1);

    if (existing.length > 0) {
      await db.update(userFeesTable)
        .set({ rate: String(rateDecimal), updatedAt: new Date() })
        .where(eq(userFeesTable.id, existing[0].id));
    } else {
      await db.insert(userFeesTable).values({
        userId,
        country: GLOBAL_COUNTRY,
        operator: GLOBAL_OPERATOR,
        transactionType,
        rate: String(rateDecimal),
        minFee: 0,
        maxFee: null,
      });
    }

    req.log.info({ adminId: req.userId, targetUserId: userId, transactionType, rate }, "Global fee set");
    res.json({ success: true, message: "Taux mis à jour" });
  } catch (err) {
    req.log.error({ err }, "Admin set global fee error");
    res.status(500).json({ error: "InternalError", message: "Failed to set global fee" });
  }
});

// DELETE /admin/users/:id/global-fees/:type — reset a global fee to default
router.delete("/users/:id/global-fees/:type", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  const type = String(req.params.type);
  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }

  try {
    await db.delete(userFeesTable).where(and(
      eq(userFeesTable.userId, userId),
      eq(userFeesTable.country, GLOBAL_COUNTRY),
      eq(userFeesTable.operator, GLOBAL_OPERATOR),
      eq(userFeesTable.transactionType, type),
    ));
    req.log.info({ adminId: req.userId, userId, type }, "Global fee reset to default");
    res.json({ success: true, message: "Taux réinitialisé au défaut" });
  } catch (err) {
    req.log.error({ err }, "Admin delete global fee error");
    res.status(500).json({ error: "InternalError", message: "Failed to reset fee" });
  }
});

// PUT /admin/users/:id/fees — set custom fee overrides for a user
router.put("/users/:id/fees", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }

  const schema = z.object({
    country: z.string().length(2),
    operator: z.string().min(1).max(20),
    transactionType: z.enum(["DEPOSIT", "WITHDRAWAL", "TRANSFER"]),
    rate: z.number().min(0).max(1),
    minFee: z.number().int().min(0),
    maxFee: z.number().int().min(0).nullable(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Données invalides" });
    return;
  }

  const { country, operator, transactionType, rate, minFee, maxFee } = parse.data;

  try {
    const existing = await db
      .select({ id: userFeesTable.id })
      .from(userFeesTable)
      .where(and(
        eq(userFeesTable.userId, userId),
        eq(userFeesTable.country, country),
        eq(userFeesTable.operator, operator),
        eq(userFeesTable.transactionType, transactionType),
      ))
      .limit(1);

    if (existing.length > 0) {
      await db.update(userFeesTable)
        .set({ rate: String(rate), minFee, maxFee, updatedAt: new Date() })
        .where(eq(userFeesTable.id, existing[0].id));
    } else {
      await db.insert(userFeesTable).values({ userId, country, operator, transactionType, rate: String(rate), minFee, maxFee });
    }

    req.log.info({ adminId: req.userId, targetUserId: userId, country, operator, transactionType }, "Custom fee set");
    res.json({ success: true, message: "Frais mis à jour" });
  } catch (err) {
    req.log.error({ err }, "Admin set fee error");
    res.status(500).json({ error: "InternalError", message: "Failed to set fee" });
  }
});

// DELETE /admin/users/:id/fees/:feeId — remove a custom fee override
router.delete("/users/:id/fees/:feeId", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  const feeId = parseInt(String(req.params.feeId), 10);
  if (isNaN(userId) || isNaN(feeId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid ID" });
    return;
  }

  try {
    await db.delete(userFeesTable).where(and(eq(userFeesTable.id, feeId), eq(userFeesTable.userId, userId)));
    req.log.info({ adminId: req.userId, feeId }, "Custom fee removed");
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Admin delete fee error");
    res.status(500).json({ error: "InternalError", message: "Failed to delete fee" });
  }
});

// Build user fee rows from the same fee source as transaction processing.
const ALL_OPERATOR_FEES = Object.entries(FEE_TABLE).flatMap(([country, table]) =>
  Object.entries(table).flatMap(([operator, config]) =>
    config?.DEPOSIT && config?.WITHDRAWAL
      ? [{
          country: country.toUpperCase(),
          operator: operator.toUpperCase(),
          pixpayDeposit: config.DEPOSIT.rate,
          pixpayWithdrawal: config.WITHDRAWAL.rate,
        }]
      : [],
  ),
);

async function getCurrentAfribapayRouteCatalog() {
  if (!isAfribapayConfigured()) {
    throw new Error("Afribapay is not configured; its live route catalogue cannot be verified.");
  }
  const routes = await getAfribapayRouteCatalog((country) => CURRENCY_MAP[country as Country]);
  const missing = routes.filter((route) => {
    const feeConfig = FEE_TABLE[route.country as Country]?.[route.operator as Operator];
    return !feeConfig?.DEPOSIT || (route.supportsPayout && !feeConfig.WITHDRAWAL);
  });
  if (missing.length > 0) {
    throw new Error(
      `Afribapay returned routes without YookPay fee definitions: ${missing
        .map((route) => `${route.country}:${route.operator}`)
        .join(", ")}`,
    );
  }
  return routes;
}

async function isAccountProviderRouteAvailable(
  provider: AccountOperatorProvider,
  country: string,
  operator: string,
  type: "DEPOSIT" | "WITHDRAWAL",
): Promise<boolean> {
  try {
    if (provider === "ACCOUNTPE") {
      const configured = type === "DEPOSIT" ? isAccountPePayinConfigured() : isAccountPePayoutConfigured();
      return configured && !!await getAccountPeMethod(country, operator);
    }
    if (provider === "PAYDUNYA") {
      const configured = type === "DEPOSIT" ? isPaydunyaSoftPayConfigured() : isPaydunyaConfigured("WITHDRAWAL");
      return configured && !!getPaydunyaChannel(country, operator, type);
    }
    if (provider === "MESOMB") {
      return isMeSombConfigured() && !!await getMeSombServiceForRoute(country, operator);
    }
    if (provider === "AFRIBAPAY") {
      const currency = CURRENCY_MAP[country as Country];
      if (!currency || !isAfribapayConfigured(type)) return false;
      const route = await getAfribapayRoute(country, operator, currency, type);
      return !!route && (type === "DEPOSIT" ? route.supportsPayin : route.supportsPayout);
    }
    if (provider === "PIXPAY" && !isPixPayDocumentedRouteImplemented(country, operator, type)) {
      return false;
    }
    const currency = CURRENCY_MAP[country as Country];
    if (!currency) return false;
    const table = provider === "PIXPAY"
      ? sql`SELECT 1 FROM pixpay_services WHERE operator = ${operator} AND currency = ${currency} AND type = ${type} AND active = TRUE AND service_id > 0 AND (country = ${country} OR country IS NULL) LIMIT 1`
      : provider === "MAVIANCE"
        ? sql`SELECT 1 FROM maviance_services WHERE operator = ${operator} AND currency = ${currency} AND type = ${type} AND active = TRUE AND (country = ${country} OR country IS NULL) LIMIT 1`
        : sql`SELECT 1 FROM pawapay_services WHERE operator = ${operator} AND currency = ${currency} AND type = ${type} AND active = TRUE AND country = ${country} LIMIT 1`;
    return (await db.execute(table)).rows.length > 0;
  } catch {
    return false;
  }
}

// GET /admin/users/:id/operator-fees — get all operator fees for a user (merged defaults + overrides)
router.get("/users/:id/operator-fees", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }
  try {
    const rows = await pgQuery<{
      country: string; operator: string;
      pixpay_deposit: string; pixpay_withdrawal: string;
      margin_deposit: string | null; margin_withdrawal: string | null;
    }>(
      "SELECT country, operator, pixpay_deposit, pixpay_withdrawal, margin_deposit, margin_withdrawal FROM user_operator_fees WHERE user_id = $1",
      [userId]
    );
    const saved = new Map(rows.rows.map((r) => [`${r.country}__${r.operator}`, r]));
    const providerRows = await pgQuery<{
      country: string;
      operator: string;
      type: string;
      provider: string;
    }>(
      "SELECT country, operator, type, provider FROM user_operator_provider_overrides WHERE user_id = $1",
      [userId],
    );
    const providerOverrides = new Map(
      providerRows.rows.map((row) => [
        `${row.country.toUpperCase()}__${row.operator.toUpperCase()}__${row.type.toUpperCase()}`,
        row.provider as AccountOperatorProvider,
      ]),
    );
    const [globalRows, globalProviderRows, globalProviderConfigRows] = await Promise.all([
      pgQuery<{
      country: string;
      operator: string;
      provider_fee_deposit: string;
      provider_fee_withdrawal: string;
      yook_margin_deposit: string | null;
      yook_margin_withdrawal: string | null;
      }>(`
      SELECT country, operator,
        COALESCE(provider_fee_deposit, provider_fee) AS provider_fee_deposit,
        COALESCE(provider_fee_withdrawal, provider_fee) AS provider_fee_withdrawal,
        COALESCE(yook_margin_deposit, yook_margin) AS yook_margin_deposit,
        COALESCE(yook_margin_withdrawal, yook_margin) AS yook_margin_withdrawal
      FROM global_operator_fees
      `),
      pgQuery<{
        country: string;
        operator: string;
        provider: string;
        transaction_type: string;
        provider_fee: string;
      }>(
        "SELECT country, operator, provider, transaction_type, provider_fee FROM global_provider_fees",
      ).catch(() => ({ rows: [] as {
        country: string;
        operator: string;
        provider: string;
        transaction_type: string;
        provider_fee: string;
      }[] })),
      pgQuery<{
        country: string;
        operator: string;
        type: string;
        provider: string;
      }>("SELECT country, operator, type, provider FROM payment_provider_config"),
    ]);
    const globalFees = new Map(globalRows.rows.map((row) => [`${row.country}__${row.operator}`, row]));
    const providerFees = new Map(
      globalProviderRows.rows.map((row) => [
        `${row.country.toUpperCase()}__${row.operator.toUpperCase()}__${row.provider.toUpperCase()}__${row.transaction_type.toUpperCase()}`,
        Number(row.provider_fee),
      ]),
    );
    const globalProviderConfig = new Map(
      globalProviderConfigRows.rows.map((row) => [
        `${row.country.toUpperCase()}__${row.operator.toUpperCase()}__${row.type.toUpperCase()}`,
        row.provider,
      ]),
    );
    const defaultMargin = await getDefaultMargin();
    const afribaCatalog = await getCurrentAfribapayRouteCatalog();
    const afribaRoutesByKey = new Map(
      afribaCatalog.map((route) => [`${route.country}:${route.operator}`, route]),
    );

    const result = ALL_OPERATOR_FEES
      .filter((def) => afribaRoutesByKey.has(`${def.country}:${def.operator}`))
      .map((def) => {
      const key = `${def.country}__${def.operator}`;
      const row = saved.get(key);
      const global = globalFees.get(key);
      const depositDefaultProvider = resolvePaymentProvider(
        globalProviderConfig.get(`${key}__DEPOSIT`),
        process.env["PAYMENT_PROVIDER"],
      );
      const withdrawalDefaultProvider = resolvePaymentProvider(
        globalProviderConfig.get(`${key}__WITHDRAWAL`),
        process.env["PAYMENT_PROVIDER"],
      );
      const providerFeesDeposit = Object.fromEntries(
        ACCOUNT_OPERATOR_PROVIDERS.map((provider) => [
          provider,
          resolveProviderFeeRate({
            provider,
            defaultProvider: depositDefaultProvider,
            savedProviderFee: providerFees.get(`${key}__${provider}__DEPOSIT`),
            legacyProviderFee: global ? Number(global.provider_fee_deposit) : undefined,
            fallbackProviderFee: def.pixpayDeposit,
          }),
        ]),
      ) as Record<AccountOperatorProvider, number>;
      const providerFeesWithdrawal = Object.fromEntries(
        ACCOUNT_OPERATOR_PROVIDERS.map((provider) => [
          provider,
          resolveProviderFeeRate({
            provider,
            defaultProvider: withdrawalDefaultProvider,
            savedProviderFee: providerFees.get(`${key}__${provider}__WITHDRAWAL`),
            legacyProviderFee: global ? Number(global.provider_fee_withdrawal) : undefined,
            fallbackProviderFee: def.pixpayWithdrawal,
          }),
        ]),
      ) as Record<AccountOperatorProvider, number>;
      const selectedDepositProvider =
        providerOverrides.get(`${key}__DEPOSIT`) ?? depositDefaultProvider;
      const selectedWithdrawalProvider =
        providerOverrides.get(`${key}__WITHDRAWAL`) ?? withdrawalDefaultProvider;
      const marginDepositOverride = parseUserOperatorMargin(row?.margin_deposit);
      const marginWithdrawalOverride = parseUserOperatorMargin(row?.margin_withdrawal);
      const marginDepositDefault = resolveUserOperatorMargin(global?.yook_margin_deposit, defaultMargin);
      const marginWithdrawalDefault = resolveUserOperatorMargin(global?.yook_margin_withdrawal, defaultMargin);
      return {
        country: def.country,
        countryName: afribaRoutesByKey.get(`${def.country}:${def.operator}`)?.countryName ?? def.country,
        countryFlag: afribaRoutesByKey.get(`${def.country}:${def.operator}`)?.countryFlag ?? null,
        operator: def.operator,
        operatorName: afribaRoutesByKey.get(`${def.country}:${def.operator}`)?.providerName ?? def.operator,
        pixpayDeposit: providerFeesDeposit[selectedDepositProvider],
        pixpayWithdrawal: providerFeesWithdrawal[selectedWithdrawalProvider],
        providerFeesDeposit,
        providerFeesWithdrawal,
        marginDeposit: marginDepositOverride ?? marginDepositDefault,
        marginWithdrawal: marginWithdrawalOverride ?? marginWithdrawalDefault,
        marginDepositOverride,
        marginWithdrawalOverride,
        marginDepositDefault,
        marginWithdrawalDefault,
        providerDeposit: providerOverrides.get(`${def.country}__${def.operator}__DEPOSIT`) ?? null,
        providerWithdrawal: providerOverrides.get(`${def.country}__${def.operator}__WITHDRAWAL`) ?? null,
        isCustom: marginDepositOverride !== null || marginWithdrawalOverride !== null,
      };
    });

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Get operator fees error");
    res.status(500).json({ error: "InternalError", message: "Failed to get operator fees" });
  }
});

// PUT /admin/users/:id/operator-fees — save personal margins and provider choices
router.put("/users/:id/operator-fees", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }

  const personalMarginSchema = z.number()
    .min(0)
    .max(1)
    .refine((value) => Math.abs(value * 10_000 - Math.round(value * 10_000)) < 1e-7, {
      message: "Les frais personnalisés sont limités à deux décimales en pourcentage.",
    })
    .nullable();
  const rowSchema = z.object({
    country: z.string().length(2).toUpperCase(),
    operator: z.string().min(2).max(20).toUpperCase(),
    pixpayDeposit: z.number().min(0).max(1).optional(),
    pixpayWithdrawal: z.number().min(0).max(1).optional(),
    marginDeposit: personalMarginSchema,
    marginWithdrawal: personalMarginSchema,
    providerDeposit: z.enum(ACCOUNT_OPERATOR_PROVIDERS).nullable().optional(),
    providerWithdrawal: z.enum(ACCOUNT_OPERATOR_PROVIDERS).nullable().optional(),
  });
  const schema = z.array(rowSchema).min(1);
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Données invalides" });
    return;
  }

  try {
    const existingFeeRows = await pgQuery<{ country: string; operator: string }>(
      "SELECT country, operator FROM user_operator_fees WHERE user_id = $1",
      [userId],
    );
    const existingFeeKeys = new Set(
      existingFeeRows.rows.map((row) =>
        `${row.country.toUpperCase()}__${row.operator.toUpperCase()}`,
      ),
    );
    const existingResult = await pgQuery<{
      country: string;
      operator: string;
      type: string;
      provider: string;
    }>(
      "SELECT country, operator, type, provider FROM user_operator_provider_overrides WHERE user_id = $1",
      [userId],
    );
    const existingByRoute = new Map(
      existingResult.rows.map((row) => [
        `${row.country.toUpperCase()}__${row.operator.toUpperCase()}__${row.type.toUpperCase()}`,
        row.provider,
      ]),
    );
    const afribaCatalog = await getCurrentAfribapayRouteCatalog();
    const afribaRouteKeys = new Set(
      afribaCatalog.map((route) => `${route.country}:${route.operator}`),
    );
    if (parse.data.some((row) => !afribaRouteKeys.has(`${row.country.toUpperCase()}:${row.operator.toUpperCase()}`))) {
      res.status(400).json({
        error: "UnsupportedAfribapayRoute",
        message: "Les frais personnalisés ne peuvent être réglés que pour les routes du catalogue Afribapay.",
      });
      return;
    }

    for (const row of parse.data) {
      const depositKey = `${row.country.toUpperCase()}__${row.operator.toUpperCase()}__DEPOSIT`;
      const withdrawalKey = `${row.country.toUpperCase()}__${row.operator.toUpperCase()}__WITHDRAWAL`;
      const providerChanges = [
        {
          type: "DEPOSIT" as const,
          selected: row.providerDeposit,
          previous: existingByRoute.get(depositKey) ?? null,
        },
        {
          type: "WITHDRAWAL" as const,
          selected: row.providerWithdrawal,
          previous: existingByRoute.get(withdrawalKey) ?? null,
        },
      ];
      for (const route of providerChanges) {
        if (route.selected && route.selected !== route.previous &&
            !await isAccountProviderRouteAvailable(
              route.selected,
              row.country.toUpperCase(),
              row.operator.toUpperCase(),
              route.type,
            )) {
          res.status(400).json({
            error: "ServiceNotAvailable",
            message: `Le fournisseur sélectionné n’est pas actif pour ${route.type === "DEPOSIT" ? "le dépôt" : "le retrait"} de cet opérateur et de ce pays.`,
          });
          return;
        }
      }
    }

    for (const row of parse.data) {
      if (row.marginDeposit !== null || row.marginWithdrawal !== null) {
        const [globalDeposit, globalWithdrawal] = await Promise.all([
          getGlobalOperatorFeeBreakdown(
            row.country,
            row.operator,
            "DEPOSIT",
            row.providerDeposit ?? undefined,
          ),
          getGlobalOperatorFeeBreakdown(
            row.country,
            row.operator,
            "WITHDRAWAL",
            row.providerWithdrawal ?? undefined,
          ),
        ]);
        await pgQuery(
          `INSERT INTO user_operator_fees (user_id, country, operator, pixpay_deposit, pixpay_withdrawal, margin_deposit, margin_withdrawal, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
           ON CONFLICT (user_id, country, operator) DO UPDATE SET
             margin_deposit = EXCLUDED.margin_deposit,
             margin_withdrawal = EXCLUDED.margin_withdrawal,
             updated_at = NOW()`,
          [
            userId,
            row.country,
            row.operator,
            globalDeposit?.providerFee ??
              FEE_TABLE[row.country as Country]?.[row.operator as Operator]?.DEPOSIT.rate ??
              0,
            globalWithdrawal?.providerFee ??
              FEE_TABLE[row.country as Country]?.[row.operator as Operator]?.WITHDRAWAL.rate ??
              0,
            row.marginDeposit,
            row.marginWithdrawal,
          ]
        );
      } else if (existingFeeKeys.has(
        `${row.country.toUpperCase()}__${row.operator.toUpperCase()}`,
      )) {
        await pgQuery(
          `UPDATE user_operator_fees
           SET margin_deposit = NULL, margin_withdrawal = NULL, updated_at = NOW()
           WHERE user_id = $1 AND country = $2 AND operator = $3`,
          [userId, row.country, row.operator],
        );
      }

      for (const [type, selected] of [
        ["DEPOSIT", row.providerDeposit],
        ["WITHDRAWAL", row.providerWithdrawal],
      ] as const) {
        if (selected === undefined) continue;
        const routeKey = `${row.country.toUpperCase()}__${row.operator.toUpperCase()}__${type}`;
        const previous = existingByRoute.get(routeKey) ?? null;
        if (selected === previous) continue;
        if (selected === null) {
          await pgQuery(
            "DELETE FROM user_operator_provider_overrides WHERE user_id = $1 AND country = $2 AND operator = $3 AND type = $4",
            [userId, row.country, row.operator, type],
          );
        } else {
          await pgQuery(
            `INSERT INTO user_operator_provider_overrides (user_id, country, operator, type, provider, updated_at)
             VALUES ($1, $2, $3, $4, $5, NOW())
             ON CONFLICT (user_id, country, operator, type) DO UPDATE SET
               provider = EXCLUDED.provider,
               updated_at = NOW()`,
            [userId, row.country, row.operator, type, selected],
          );
        }
      }
    }
    req.log.info({ adminId: req.userId, userId, count: parse.data.length }, "Operator fees updated");
    res.json({ success: true, message: "Réglages du compte mis à jour." });
  } catch (err) {
    req.log.error({ err }, "Put operator fees error");
    res.status(500).json({ error: "InternalError", message: "Failed to update operator fees" });
  }
});

// PATCH /admin/kyc/:docId — verify or reject a KYC document
router.patch("/kyc/:docId", async (req: AuthRequest, res) => {
  const docId = parseInt(String(req.params.docId), 10);
  if (isNaN(docId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid document ID" });
    return;
  }

  const schema = z.discriminatedUnion("status", [
    z.object({ status: z.literal("VERIFIED"), notes: z.string().max(500).optional() }),
    z.object({ status: z.literal("REJECTED"), notes: z.string().trim().min(1, "Indiquez le motif du rejet.").max(500) }),
    z.object({ status: z.literal("PENDING"), notes: z.string().max(500).optional() }),
  ]);

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Statut invalide" });
    return;
  }

  try {
    const [doc] = await db
      .select({
        id: kycDocumentsTable.id,
        userId: kycDocumentsTable.userId,
        type: kycDocumentsTable.type,
        status: kycDocumentsTable.status,
      })
      .from(kycDocumentsTable)
      .where(eq(kycDocumentsTable.id, docId))
      .limit(1);
    if (!doc) {
      res.status(404).json({ error: "NotFound", message: "Document introuvable" });
      return;
    }

    const isKybDocument = doc.type.startsWith("KYB_");
    const requiredTypes = isKybDocument ? REQUIRED_KYB_DOCUMENTS : REQUIRED_KYC_DOCUMENTS;
    const reviewResult = await db.transaction(async (tx) => {
      await tx.update(kycDocumentsTable)
        .set({
          status: parse.data.status,
          notes: parse.data.status === "REJECTED" ? parse.data.notes : null,
          updatedAt: new Date(),
        })
        .where(eq(kycDocumentsTable.id, docId));

      if (parse.data.status !== "REJECTED") {
        return { allRequiredDocumentsRejected: false };
      }

      const categoryDocuments = await tx
        .select({ type: kycDocumentsTable.type, status: kycDocumentsTable.status })
        .from(kycDocumentsTable)
        .where(and(
          eq(kycDocumentsTable.userId, doc.userId),
          inArray(kycDocumentsTable.type, [...requiredTypes]),
        ));
      const allRequiredDocumentsRejected = areAllRequiredDocumentsRejected(categoryDocuments, requiredTypes);
      const nextProfileStatus = allRequiredDocumentsRejected ? "REJECTED" : "PENDING";
      const [profile] = await tx
        .select({ kycStatus: kycProfilesTable.kycStatus, kybStatus: kycProfilesTable.kybStatus })
        .from(kycProfilesTable)
        .where(eq(kycProfilesTable.userId, doc.userId))
        .limit(1);
      const preserveApprovedKybStatus = isKybDocument &&
        shouldPreserveApprovedKybStatus(doc.type, profile?.kybStatus);

      if (isKybDocument) {
        if (profile) {
          await tx.update(kycProfilesTable)
            .set(preserveApprovedKybStatus
              ? { updatedAt: new Date() }
              : { kybStatus: nextProfileStatus, updatedAt: new Date() })
            .where(eq(kycProfilesTable.userId, doc.userId));
        } else {
          await tx.insert(kycProfilesTable).values({
            userId: doc.userId,
            kycStatus: "NOT_STARTED",
            kybStatus: nextProfileStatus,
          });
        }
      } else if (profile) {
        await tx.update(kycProfilesTable)
          .set({ kycStatus: nextProfileStatus, updatedAt: new Date() })
          .where(eq(kycProfilesTable.userId, doc.userId));
      } else {
        await tx.insert(kycProfilesTable).values({
          userId: doc.userId,
          kycStatus: nextProfileStatus,
          kybStatus: "NOT_STARTED",
        });
      }

      return { allRequiredDocumentsRejected: allRequiredDocumentsRejected && !preserveApprovedKybStatus };
    });

    if (parse.data.status === "REJECTED" && doc.status !== "REJECTED") {
      const categoryName = isKybDocument ? "KYB" : "KYC";
      await createNotification(
        doc.userId,
        "KYC",
        reviewResult.allRequiredDocumentsRejected ? `Dossier ${categoryName} rejeté` : "Document à corriger",
        reviewResult.allRequiredDocumentsRejected
          ? "Toutes les pièces requises de votre dossier ont été rejetées. Consultez les motifs et remplacez les fichiers concernés."
          : "Une pièce de votre dossier a été rejetée. Consultez le motif dans votre espace KYC et renvoyez uniquement cette pièce.",
      );
    }

    req.log.info({ adminId: req.userId, docId, status: parse.data.status, userId: doc.userId }, "KYC status updated");
    res.json({ success: true, message: `Document ${parse.data.status === "VERIFIED" ? "vérifié" : parse.data.status === "REJECTED" ? "rejeté" : "remis en attente"}` });
  } catch (err) {
    req.log.error({ err }, "Admin KYC update error");
    res.status(500).json({ error: "InternalError", message: "Failed to update KYC" });
  }
});

// GET /admin/kyc — list all KYC submissions grouped by user (profile + docs, no file_data)
router.get("/kyc", async (req: AuthRequest, res) => {
  const parsedUserId = z.coerce.number().int().positive().optional().safeParse(req.query.userId);
  if (!parsedUserId.success) {
    res.status(400).json({ message: "Identifiant utilisateur invalide." });
    return;
  }
  const targetUserId = parsedUserId.data;
  try {
    const profilesRes = await pgQuery<any>(`
      SELECT
        kp.*,
        u.name AS user_name,
        u.email AS user_email
      FROM kyc_profiles kp
      INNER JOIN users u ON u.id = kp.user_id
      ${targetUserId ? "WHERE kp.user_id = $1" : ""}
      ORDER BY kp.updated_at DESC
    `, targetUserId ? [targetUserId] : []);

    const userIds = profilesRes.rows.map((r: any) => r.user_id);
    let docRows: any[] = [];
    if (userIds.length > 0) {
      const { rows } = await pool.query(`
        SELECT id, user_id, type, status, file_name, notes, created_at, updated_at
        FROM kyc_documents
        WHERE user_id = ANY($1::int[])
      `, [userIds]);
      docRows = rows;
    }

    const docsMap: Record<number, any[]> = {};
    for (const d of docRows) {
      if (!docsMap[d.user_id]) docsMap[d.user_id] = [];
      docsMap[d.user_id].push({
        id: d.id, userId: d.user_id, type: d.type, status: d.status,
        fileName: d.file_name, notes: d.notes, createdAt: d.created_at, updatedAt: d.updated_at,
      });
    }

    const submissions = profilesRes.rows.map((p: any) => ({
      userId: p.user_id,
      userName: p.user_name,
      userEmail: p.user_email,
      profile: {
        id: p.id,
        fullName: p.full_name,
        dateOfBirth: p.date_of_birth,
        docType: p.doc_type,
        docNumber: p.doc_number,
        kycStatus: p.kyc_status,
        businessDescription: p.business_description,
        businessWebsite: safeHttpsLinkForDisplay(p.business_website),
        businessCategory: p.business_category,
        businessType: p.business_type,
        niuNumber: p.niu_number,
        rccmNumber: p.rccm_number,
        kybStatus: p.kyb_status,
        adminNotes: p.admin_notes,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
        hasSignature: !!p.signature_data,
      },
      documents: docsMap[p.user_id] ?? [],
    }));

    res.json({ submissions });
  } catch (err) {
    req.log.error({ err }, "Admin list KYC error");
    res.status(500).json({ error: "InternalError", message: "Failed to fetch KYC submissions" });
  }
});

// GET /admin/kyc/doc/:docId/file — stream a document through the admin-only API.
router.get("/kyc/doc/:docId/file", async (req: AuthRequest, res) => {
  const docId = parseInt(String(req.params.docId), 10);
  if (isNaN(docId)) { res.status(400).json({ error: "ValidationError", message: "ID invalide" }); return; }
  try {
    const [document] = await db.select({
      fileData: kycDocumentsTable.fileData,
      fileName: kycDocumentsTable.fileName,
    })
      .from(kycDocumentsTable)
      .where(eq(kycDocumentsTable.id, docId))
      .limit(1);
    if (!document) {
      res.status(404).json({ error: "NotFound", message: "Document introuvable" });
      return;
    }

    const fileName = (document.fileName || `document-kyc-${docId}`)
      .replace(/[\\/"\r\n\u0000-\u001f]/g, "_")
      .slice(0, 255);
    const encodedFileName = encodeURIComponent(fileName)
      .replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
    const fallbackFileName = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${fallbackFileName}"; filename*=UTF-8''${encodedFileName}`,
    );
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("X-Content-Type-Options", "nosniff");

    const objectKey = fromKycR2StorageReference(document.fileData);
    if (objectKey) {
      const object = await getKycR2Object(objectKey);
      const contentType = object.contentType?.toLowerCase();
      if (!contentType || !KYC_DOCUMENT_MIME_TYPES.includes(contentType as typeof KYC_DOCUMENT_MIME_TYPES[number])) {
        object.body.destroy();
        res.status(415).json({ error: "UnsupportedDocument", message: "Type de document non pris en charge." });
        return;
      }
      res.setHeader("Content-Type", contentType);
      if (typeof object.contentLength === "number") {
        res.setHeader("Content-Length", object.contentLength);
      }
      object.body.on("error", (error) => {
        req.log.error({ err: error, docId }, "KYC document stream from R2 failed");
        if (!res.headersSent) res.status(502).end();
        else res.destroy(error);
      });
      object.body.pipe(res);
      return;
    }

    const legacyFile = parseLegacyKycDataUrl(document.fileData);
    if (!legacyFile) {
      res.status(404).json({ error: "NotFound", message: "Fichier du document introuvable" });
      return;
    }
    res.setHeader("Content-Type", legacyFile.mimeType);
    res.setHeader("Content-Length", legacyFile.bytes.length);
    res.end(legacyFile.bytes);
  } catch (err) {
    req.log.error({ err, docId }, "Admin KYC document retrieval failed");
    res.status(502).json({ error: "StorageUnavailable", message: "Impossible de récupérer ce document." });
  }
});

// GET /admin/kyc/signature/:userId — stream a signature through the admin-only API.
router.get("/kyc/signature/:userId", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.userId), 10);
  if (isNaN(userId)) { res.status(400).json({ error: "ValidationError", message: "ID invalide" }); return; }
  try {
    const result = await pgQuery<{ signature_data: string | null }>(
      `SELECT signature_data FROM kyc_profiles WHERE user_id = $1`,
      [userId],
    );
    const signatureData = result.rows[0]?.signature_data;
    if (!signatureData) { res.status(404).json({ error: "NotFound" }); return; }

    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const objectKey = fromKycR2StorageReference(signatureData);
    if (objectKey) {
      const object = await getKycR2Object(objectKey);
      const contentType = object.contentType?.toLowerCase();
      if (!contentType || !KYC_DOCUMENT_MIME_TYPES.includes(contentType as typeof KYC_DOCUMENT_MIME_TYPES[number])) {
        object.body.destroy();
        res.status(415).json({ error: "UnsupportedDocument" });
        return;
      }
      res.setHeader("Content-Type", contentType);
      if (typeof object.contentLength === "number") {
        res.setHeader("Content-Length", object.contentLength);
      }
      object.body.on("error", (error) => {
        req.log.error({ err: error, userId }, "KYB signature stream from R2 failed");
        if (!res.headersSent) res.status(502).end();
        else res.destroy(error);
      });
      object.body.pipe(res);
      return;
    }

    const legacySignature = parseLegacyKycDataUrl(signatureData);
    if (!legacySignature) { res.status(404).json({ error: "NotFound" }); return; }
    res.setHeader("Content-Type", legacySignature.mimeType);
    res.setHeader("Content-Length", legacySignature.bytes.length);
    res.end(legacySignature.bytes);
  } catch (err) {
    req.log.error({ err, userId }, "Admin KYB signature retrieval failed");
    res.status(502).json({ error: "StorageUnavailable", message: "Impossible de récupérer la signature." });
  }
});

// PATCH /admin/kyc/profile/:userId — update KYC/KYB profile status
router.patch("/kyc/profile/:userId", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.userId), 10);
  if (isNaN(userId)) { res.status(400).json({ error: "ValidationError", message: "ID invalide" }); return; }
  const schema = z.object({
    kycStatus: z.enum(["NOT_STARTED", "PENDING", "APPROVED", "VERIFIED", "REJECTED"]).optional(),
    kybStatus: z.enum(["NOT_STARTED", "PENDING", "APPROVED", "VERIFIED", "REJECTED"]).optional(),
    adminNotes: z.string().max(1000).optional(),
    kybOverrideReason: z.string().trim().min(3).max(500).optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "ValidationError", message: "Données invalides" }); return; }
  const isRejectingProfile = parse.data.kycStatus === "REJECTED" || parse.data.kybStatus === "REJECTED";
  if (isRejectingProfile && !parse.data.adminNotes?.trim()) {
    res.status(400).json({ error: "ValidationError", message: "Indiquez le motif du rejet." });
    return;
  }
  if (isRejectingProfile && (parse.data.adminNotes?.trim().length ?? 0) > 500) {
    res.status(400).json({ error: "ValidationError", message: "Le motif du rejet ne peut pas dépasser 500 caractères." });
    return;
  }
  try {
    const { kycStatus, adminNotes, kybOverrideReason } = parse.data;
    const kybStatus = kycStatus === "NOT_STARTED" ? "NOT_STARTED" : parse.data.kybStatus;
    const isKybApproval = kybStatus === "APPROVED" || kybStatus === "VERIFIED";
    if (kybOverrideReason && !isKybApproval) {
      res.status(400).json({
        error: "ValidationError",
        message: "Le motif de dérogation ne peut être utilisé que pour approuver le KYB.",
      });
      return;
    }

    const currentProfileRows = isKybApproval
      ? await db
        .select({ kycStatus: kycProfilesTable.kycStatus })
        .from(kycProfilesTable)
        .where(eq(kycProfilesTable.userId, userId))
        .limit(1)
      : [];
    const effectiveKycStatus = kycStatus ?? currentProfileRows[0]?.kycStatus ?? "NOT_STARTED";
    if (
      isKybApproval &&
      effectiveKycStatus !== "APPROVED" &&
      effectiveKycStatus !== "VERIFIED"
    ) {
      res.status(409).json({
        error: "KycPending",
        message: "Approuvez le KYC avant d’activer le KYB.",
      });
      return;
    }

    const missingKybTypes = isKybApproval
      ? await getMissingRequiredDocuments(userId, REQUIRED_KYB_DOCUMENTS)
      : [];
    const documentActions = [
      { status: kycStatus, requiredTypes: REQUIRED_KYC_DOCUMENTS, label: "KYC" },
      { status: kybStatus, requiredTypes: REQUIRED_KYB_DOCUMENTS, label: "KYB" },
    ].filter((action) =>
      action.status === "APPROVED" ||
      action.status === "VERIFIED" ||
      action.status === "REJECTED",
    );

    for (const action of documentActions) {
      if (action.status !== "APPROVED" && action.status !== "VERIFIED") continue;
      const missingTypes = action.label === "KYB"
        ? missingKybTypes
        : await getMissingRequiredDocuments(userId, action.requiredTypes);
      if (missingTypes.length === 0) continue;

      const hasKybOverride = action.label === "KYB" && Boolean(kybOverrideReason);
      if (!hasKybOverride) {
        res.status(409).json({
          error: "DocumentsPending",
          message: action.label === "KYC"
            ? "Téléversez le recto, le verso et le selfie avant d’approuver le KYC."
            : "Ajoutez les documents manquants ou indiquez un motif de dérogation pour approuver le KYB.",
        });
        return;
      }
    }

    // Si le KYC est désactivé, le KYB est automatiquement désactivé aussi.
    const { previousProfile, saved } = await db.transaction(async (tx) => {
      const previousRows = await tx
        .select({
          kycStatus: kycProfilesTable.kycStatus,
          kybStatus: kycProfilesTable.kybStatus,
          adminNotes: kycProfilesTable.adminNotes,
        })
        .from(kycProfilesTable)
        .where(eq(kycProfilesTable.userId, userId))
        .limit(1);
      const previousProfile = previousRows[0] ?? {
        kycStatus: "NOT_STARTED",
        kybStatus: "NOT_STARTED",
        adminNotes: null,
      };

      for (const action of documentActions) {
        const documentStatus = action.status === "REJECTED" ? "REJECTED" : "VERIFIED";
        await tx.update(kycDocumentsTable)
          .set({
            status: documentStatus,
            notes: documentStatus === "REJECTED" ? adminNotes!.trim() : null,
            updatedAt: new Date(),
          })
          .where(and(
            eq(kycDocumentsTable.userId, userId),
            inArray(kycDocumentsTable.type, [...action.requiredTypes]),
          ));
      }

      const profileUpdates: Partial<typeof kycProfilesTable.$inferInsert> = { updatedAt: new Date() };
      if (kycStatus !== undefined) profileUpdates.kycStatus = kycStatus;
      if (kybStatus !== undefined) profileUpdates.kybStatus = kybStatus;
      const overrideNote = missingKybTypes.length > 0 && kybOverrideReason
        ? `Dérogation KYB (${new Date().toISOString()}) — pièces manquantes: ${missingKybTypes.join(", ")}; motif admin ${req.userId}: ${kybOverrideReason}`
        : null;
      const savedAdminNotes = overrideNote
        ? [adminNotes?.trim() || previousProfile.adminNotes?.trim(), overrideNote]
          .filter((note): note is string => Boolean(note))
          .join("\n")
          .slice(-1000)
        : adminNotes;
      if (savedAdminNotes !== undefined) profileUpdates.adminNotes = savedAdminNotes;

      if (previousRows.length > 0) {
        await tx.update(kycProfilesTable)
          .set(profileUpdates)
          .where(eq(kycProfilesTable.userId, userId));
      } else {
        await tx.insert(kycProfilesTable).values({
          userId,
          kycStatus: kycStatus ?? "NOT_STARTED",
          kybStatus: kybStatus ?? "NOT_STARTED",
          adminNotes: savedAdminNotes ?? null,
        });
      }

      const [saved] = await tx
        .select({ kycStatus: kycProfilesTable.kycStatus, kybStatus: kycProfilesTable.kybStatus })
        .from(kycProfilesTable)
        .where(eq(kycProfilesTable.userId, userId))
        .limit(1);
      if (
        !saved ||
        (kycStatus !== undefined && saved.kycStatus !== kycStatus) ||
        (kybStatus !== undefined && saved.kybStatus !== kybStatus)
      ) {
        throw new Error("KYC profile update could not be verified after saving.");
      }
      return { previousProfile, saved };
    });
    const wasKycApproved = previousProfile.kycStatus === "APPROVED" || previousProfile.kycStatus === "VERIFIED";
    const isKycApproved = saved.kycStatus === "APPROVED" || saved.kycStatus === "VERIFIED";
    if (!wasKycApproved && isKycApproved) {
      await createNotification(
        userId,
        "KYC",
        "Vérification KYC validée",
        "Votre vérification d’identité a été approuvée.",
      );
    } else if (previousProfile.kycStatus !== "REJECTED" && saved.kycStatus === "REJECTED") {
      await createNotification(
        userId,
        "KYC",
        "Vérification KYC refusée",
        "Votre vérification d’identité a été refusée. Consultez votre espace KYC pour les prochaines étapes.",
      );
    }

    const wasKybApproved = previousProfile.kybStatus === "APPROVED" || previousProfile.kybStatus === "VERIFIED";
    const isKybApproved = saved.kybStatus === "APPROVED" || saved.kybStatus === "VERIFIED";
    if (!wasKybApproved && isKybApproved) {
      await createNotification(
        userId,
        "KYC",
        missingKybTypes.length > 0
          ? "Vérification KYB validée par dérogation"
          : "Vérification KYB validée",
        missingKybTypes.length > 0
          ? "Votre entreprise a été approuvée par l’administration malgré des documents manquants. Veuillez transmettre les pièces restantes."
          : "La vérification de votre entreprise a été approuvée.",
      );
    } else if (previousProfile.kybStatus !== "REJECTED" && saved.kybStatus === "REJECTED") {
      await createNotification(
        userId,
        "KYC",
        "Vérification KYB refusée",
        "La vérification de votre entreprise a été refusée. Consultez votre espace KYC pour les prochaines étapes.",
      );
    }
    req.log.info({
      adminId: req.userId,
      userId,
      kycStatus,
      kybStatus,
      kybOverride: missingKybTypes.length > 0 && Boolean(kybOverrideReason),
    }, "KYC profile status updated");
    res.json({ success: true, kycStatus: saved.kycStatus, kybStatus: saved.kybStatus });
  } catch (err) {
    req.log.error({ err }, "Admin KYC profile update error");
    res.status(500).json({ error: "InternalError", message: "Erreur" });
  }
});

// PATCH /admin/users/:id/role — promote/demote user
router.patch("/users/:id/role", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }
  if (userId === req.userId) {
    res.status(400).json({ error: "Forbidden", message: "Impossible de modifier votre propre rôle" });
    return;
  }

  const schema = z.object({ role: z.enum(["USER", "ADMIN"]) });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Rôle invalide" });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      await tx.update(usersTable).set({ role: parse.data.role }).where(eq(usersTable.id, userId));
      await tx.delete(authSessionsTable).where(eq(authSessionsTable.userId, userId));
    });
    req.log.info({ adminId: req.userId, targetUserId: userId, role: parse.data.role }, "User role updated");
    res.json({ success: true, message: `Rôle mis à jour : ${parse.data.role}` });
  } catch (err) {
    req.log.error({ err }, "Admin update role error");
    res.status(500).json({ error: "InternalError", message: "Failed to update role" });
  }
});

// GET /admin/conversion — get platform-wide conversion fee settings
router.get("/conversion", async (req: AuthRequest, res) => {
  try {
    const rows = await db.execute(sql`SELECT * FROM conversion_fees ORDER BY pair`);
    res.json({ conversions: rows.rows });
  } catch (err) {
    req.log.error({ err }, "Admin get conversion error");
    res.status(500).json({ error: "InternalError", message: "Failed to fetch conversion fees" });
  }
});

// PUT /admin/conversion/:pair — update conversion fee for a pair
router.put("/conversion/:pair", async (req: AuthRequest, res) => {
  const pair = String(req.params.pair); // e.g. "XAF:XOF"
  const VALID_PAIRS = ["XAF:XOF", "XAF:CDF", "XOF:CDF"];
  if (!VALID_PAIRS.includes(pair)) {
    res.status(400).json({ error: "ValidationError", message: "Paire invalide. Valeurs acceptées : XAF:XOF, XAF:CDF, XOF:CDF" });
    return;
  }

  const schema = z.object({
    rate: z.number().min(0).max(100),
    minAmount: z.number().int().min(0),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Données invalides" });
    return;
  }

  const { rate, minAmount } = parse.data;
  try {
    await db.execute(sql`
      UPDATE conversion_fees
      SET rate = ${(rate / 100).toFixed(4)}, min_amount = ${minAmount}, updated_at = NOW()
      WHERE pair = ${pair}
    `);
    req.log.info({ adminId: req.userId, pair, rate, minAmount }, "Conversion fee updated");
    res.json({ success: true, pair, rate: rate / 100, minAmount, message: `Frais de conversion ${pair} mis à jour` });
  } catch (err) {
    req.log.error({ err }, "Admin update conversion error");
    res.status(500).json({ error: "InternalError", message: "Impossible de mettre à jour les frais de conversion" });
  }
});

// GET /admin/conversion-fees — fee breakdowns used by country and USDT conversions
router.get("/conversion-fees", async (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    res.json({ conversions: await getAdminConversionFeeRules() });
  } catch (err) {
    req.log.error({ err }, "Admin get conversion fee rules error");
    res.status(500).json({ error: "InternalError", message: "Impossible de charger les frais de conversion" });
  }
});

// PUT /admin/conversion-fees/:pair — save the two displayed fee components
router.put("/conversion-fees/:pair", async (req: AuthRequest, res) => {
  const pair = String(req.params.pair);
  if (!CONVERSION_FEE_RULES.some((definition) => definition.pair === pair)) {
    res.status(400).json({ error: "ValidationError", message: "Paire de conversion invalide" });
    return;
  }

  const schema = z.object({
    providerFeePercent: z.number().min(0).max(100),
    yookpayMarginPercent: z.number().min(0).max(100),
  }).superRefine((values, context) => {
    if (values.providerFeePercent + values.yookpayMarginPercent >= 100) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["yookpayMarginPercent"],
        message: "Le total des frais doit rester inférieur à 100 %",
      });
    }
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({
      error: "ValidationError",
      message: parse.error.issues[0]?.message ?? "Frais de conversion invalides",
    });
    return;
  }

  try {
    const [existing] = await db
      .select({ id: conversionFeeRulesTable.id })
      .from(conversionFeeRulesTable)
      .where(eq(conversionFeeRulesTable.pair, pair))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "NotFound", message: "Règle de frais introuvable" });
      return;
    }

    await db.update(conversionFeeRulesTable).set({
      providerFeeRate: (parse.data.providerFeePercent / 100).toFixed(4),
      yookpayMarginRate: (parse.data.yookpayMarginPercent / 100).toFixed(4),
      updatedAt: new Date(),
    }).where(eq(conversionFeeRulesTable.id, existing.id));

    req.log.info({
      adminId: req.userId,
      pair,
      providerFeePercent: parse.data.providerFeePercent,
      yookpayMarginPercent: parse.data.yookpayMarginPercent,
    }, "Conversion fee rule updated");
    res.json({
      success: true,
      pair,
      providerFeeRate: parse.data.providerFeePercent / 100,
      yookpayMarginRate: parse.data.yookpayMarginPercent / 100,
      feeRate: (parse.data.providerFeePercent + parse.data.yookpayMarginPercent) / 100,
    });
  } catch (err) {
    req.log.error({ err, pair }, "Admin update conversion fee rule error");
    res.status(500).json({ error: "InternalError", message: "Impossible d’enregistrer les frais de conversion" });
  }
});

// PATCH /admin/users/:id/ban — ban or unban a user
router.patch("/users/:id/ban", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }
  if (userId === req.userId) {
    res.status(400).json({ error: "Forbidden", message: "Impossible de bannir votre propre compte" });
    return;
  }

  const schema = z.object({ status: z.enum(["ACTIVE", "BANNED"]) });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Statut invalide (ACTIVE ou BANNED)" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) {
      res.status(404).json({ error: "NotFound", message: "Utilisateur introuvable" });
      return;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(usersTable)
        .set({ status: parse.data.status } as any)
        .where(eq(usersTable.id, userId));
      await tx.delete(authSessionsTable).where(eq(authSessionsTable.userId, userId));
    });

    req.log.info({ adminId: req.userId, targetUserId: userId, status: parse.data.status }, "User ban status updated");
    res.json({
      success: true,
      status: parse.data.status,
      message: parse.data.status === "BANNED" ? "Utilisateur banni avec succès" : "Utilisateur réactivé avec succès",
    });
  } catch (err) {
    req.log.error({ err }, "Admin ban user error");
    res.status(500).json({ error: "InternalError", message: "Impossible de modifier le statut" });
  }
});

// POST /admin/transactions/:id/refund-crypto — refund a stuck PENDING USDT crypto withdrawal
router.post("/transactions/:id/refund-crypto", async (req: AuthRequest, res) => {
  const txId = parseInt(String(req.params.id), 10);
  if (isNaN(txId)) { res.status(400).json({ error: "ValidationError", message: "Invalid ID" }); return; }
  try {
    const [tx] = await db.select().from(transactionsTable)
      .where(and(eq(transactionsTable.id, txId), eq(transactionsTable.status, "PENDING"), eq(transactionsTable.currency, "USDT")))
      .limit(1);
    if (!tx) { res.status(404).json({ error: "NotFound", message: "Transaction PENDING USDT introuvable" }); return; }

    const [wallet] = await db.select().from(walletsTable)
      .where(and(eq(walletsTable.userId, tx.userId), eq(walletsTable.currency, "USDT"))).limit(1);
    if (!wallet) { res.status(404).json({ error: "NotFound", message: "Portefeuille USDT introuvable" }); return; }

    const refundAmount = parseFloat(tx.amount);
    await db.update(walletsTable).set({
      balance: (parseFloat(wallet.balance) + refundAmount).toFixed(8),
      updatedAt: new Date(),
    }).where(eq(walletsTable.id, wallet.id));
    await db.update(transactionsTable).set({
      status: "FAILED",
      metadata: { ...(tx.metadata as object ?? {}), refundedAt: new Date().toISOString(), refundedBy: "admin", reason: "Retrait remboursé manuellement" },
      updatedAt: new Date(),
    }).where(eq(transactionsTable.id, txId));

    req.log.info({ adminId: req.userId, txId, refundAmount }, "Crypto withdrawal refunded by admin");
    res.json({ success: true, refundAmount, message: `${refundAmount} USDT remboursés sur le portefeuille de l'utilisateur` });
  } catch (err) {
    req.log.error({ err }, "Refund crypto error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors du remboursement" });
  }
});

// PUT /admin/users/:id/wallets/:currency — update a user's wallet balance
router.put("/users/:id/wallets/:currency", async (req: AuthRequest, res) => {
  const userId = Number(req.params.id);
  const currency = String(req.params.currency).toUpperCase();

  if (isNaN(userId)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid user ID" });
    return;
  }

  const schema = z.object({
    balance: z.union([
      z.string().regex(/^\d{1,16}(?:\.\d{1,2})?$/, "Montant invalide (maximum deux décimales)"),
      z.number().finite().nonnegative().max(Number.MAX_SAFE_INTEGER)
        .transform((amount) => amount.toFixed(2)),
    ]),
    walletId: z.number().int().positive().optional(),
    operation: z.enum(["SET", "ADD", "SUBTRACT"]).default("SET"),
    reason: z.string().max(200).optional(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Solde invalide" });
    return;
  }

  const parseCents = (amount: string): bigint => {
    const [whole, fraction = ""] = amount.split(".");
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0") || "0");
  };
  const formatCents = (cents: bigint): string =>
    `${cents / 100n}.${(cents % 100n).toString().padStart(2, "0")}`;
  const maxBalanceCents = 999_999_999_999_999_999n;

  try {
    const { oldBalance, newBalance, updatedWalletId } = await db.transaction(async (tx) => {
      const matchingWallets = await tx
        .select()
        .from(walletsTable)
        .where(and(
          eq(walletsTable.userId, userId),
          eq(walletsTable.currency, currency),
          parse.data.walletId ? eq(walletsTable.id, parse.data.walletId) : undefined,
        ))
        .limit(2)
        .for("update");
      if (matchingWallets.length > 1) {
        throw Object.assign(new Error("Précisez le portefeuille à modifier."), { status: 409 });
      }
      const wallet = matchingWallets[0];
      if (!wallet) {
        throw Object.assign(new Error(`Aucun portefeuille ${currency} pour cet utilisateur`), { status: 404 });
      }

      const oldCents = parseCents(wallet.balance);
      const inputCents = parseCents(parse.data.balance);
      const nextCents = parse.data.operation === "ADD"
        ? oldCents + inputCents
        : parse.data.operation === "SUBTRACT"
          ? oldCents - inputCents
          : inputCents;

      if (nextCents < 0n) {
        throw Object.assign(new Error("La réduction dépasse le solde disponible."), { status: 400 });
      }
      if (nextCents > maxBalanceCents) {
        throw Object.assign(new Error("Le solde final dépasse le montant maximal autorisé."), { status: 400 });
      }

      const newBalance = formatCents(nextCents);
      await tx
        .update(walletsTable)
        .set({ balance: newBalance, updatedAt: new Date() })
        .where(eq(walletsTable.id, wallet.id));
      return { oldBalance: wallet.balance, newBalance, updatedWalletId: wallet.id };
    });

    req.log.info(
      { adminId: req.userId, targetUserId: userId, walletId: updatedWalletId, currency, oldBalance, newBalance, operation: parse.data.operation, reason: parse.data.reason },
      "Admin wallet balance updated"
    );

    res.json({
      success: true,
      walletId: updatedWalletId,
      currency,
      oldBalance,
      newBalance,
      operation: parse.data.operation,
      message: `Solde ${currency} mis à jour : ${newBalance} ${currency}`,
    });
  } catch (err) {
    const updateError = err as { status?: unknown; message?: unknown };
    if (typeof updateError?.status === "number") {
      res.status(updateError.status).json({
        error: "BalanceUpdateError",
        message: typeof updateError.message === "string" ? updateError.message : "Échec de la mise à jour du solde.",
      });
      return;
    }
    req.log.error({ err }, "Admin update wallet error");
    res.status(500).json({ error: "InternalError", message: "Impossible de modifier le solde" });
  }
});

// ─── PixPay Services Configuration ─────────────────────────────────────────────

// ─── Maviance Services Configuration ────────────────────────────────────────

// GET /admin/maviance/services — list all maviance_services rows
router.get("/maviance/services", async (_req, res) => {
  try {
    const result = await db.execute(sql`
      SELECT id, operator, country, currency, type, service_id, active, notes, updated_at
      FROM maviance_services
      ORDER BY currency, country, operator, type
    `);
    res.json({ services: result.rows });
  } catch (err) {
    res.status(500).json({ error: "InternalError", message: "Impossible de charger les services Maviance" });
  }
});

// PUT /admin/maviance/services — upsert a row
router.put("/maviance/services", async (req: AuthRequest, res) => {
  const schema = z.object({
    operator:  z.string().min(2).toUpperCase(),
    country:   z.string().length(2).toUpperCase().optional().nullable(),
    currency:  z.enum(["XAF", "XOF", "CDF"]),
    type:      z.enum(["DEPOSIT", "WITHDRAWAL", "CARD"]),
    serviceId: z.number().int().min(0),
    active:    z.boolean().default(true),
    notes:     z.string().optional(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Paramètres invalides" });
    return;
  }

  const { operator, country, currency, type, serviceId, active, notes } = parse.data;
  try {
    await db.execute(sql`
      INSERT INTO maviance_services (operator, country, currency, type, service_id, active, notes, updated_at)
      VALUES (${operator}, ${country ?? null}, ${currency}, ${type}, ${serviceId}, ${active}, ${notes ?? null}, NOW())
      ON CONFLICT (operator, country, currency, type) DO UPDATE SET
        service_id = EXCLUDED.service_id, active = EXCLUDED.active, notes = EXCLUDED.notes, updated_at = NOW()
    `);
    req.log.info({ adminId: req.userId, operator, country, currency, type, serviceId, active }, "Maviance service upserted");
    res.json({ success: true, message: `Service Maviance ${operator} (${country ?? "global"}) ${currency} ${type} mis à jour` });
  } catch (err) {
    req.log.error({ err }, "Admin upsert maviance service error");
    res.status(500).json({ error: "InternalError", message: "Impossible de mettre à jour le service Maviance" });
  }
});

// POST /admin/maviance/sync-services
// Correct flow per Maviance docs:
//   GET /cashout  → all pay items for COLLECTING from customer  (= YookPay DEPOSIT)
//   GET /cashin   → all pay items for DISBURSING to customer    (= YookPay WITHDRAWAL)
//
// These endpoints use DIFFERENT service IDs from GET /service.
// Example: MTN CM cashout serviceid=20053, MTN CM cashin serviceid=20052.
// The mapping from merchant code → operator+country is hardcoded here because
// the /cashout & /cashin responses do not include country or currency fields.
router.post("/maviance/sync-services", async (req: AuthRequest, res) => {
  try {
    // Merchant code → { operator, country, currency }
    // Built from Maviance staging API observations + known countries covered.
    const MERCHANT_MAP: Record<string, { operator: string; country: string; currency: string }> = {
      // ── Cameroon (CM) — XAF ────────────────────────────────────────────────
      "MTNMOMO":        { operator: "MTN",    country: "CM", currency: "XAF" },
      "CMMTN":          { operator: "MTN",    country: "CM", currency: "XAF" },
      "CMORANGEOM":     { operator: "ORANGE", country: "CM", currency: "XAF" },
      "CMORANGEMOMO":   { operator: "ORANGE", country: "CM", currency: "XAF" },
      "CMYOOMEE":       { operator: "YOOMEE", country: "CM", currency: "XAF" },
      "YOOMEE":         { operator: "YOOMEE", country: "CM", currency: "XAF" },
      "CMYOOMEEMONEY":  { operator: "YOOMEE", country: "CM", currency: "XAF" },
      "NEXTTELMOMO":    { operator: "NEXTTEL",country: "CM", currency: "XAF" },
      "NEXTTEL":        { operator: "NEXTTEL",country: "CM", currency: "XAF" },
      "CAMTEL":         { operator: "CAMTEL", country: "CM", currency: "XAF" },
      "EUMOBILE":       { operator: "EU",     country: "CM", currency: "XAF" },
      // ── Congo-Brazzaville (CG) — XAF ────────────────────────────────────────
      "CGMTNMOMO":      { operator: "MTN",    country: "CG", currency: "XAF" },
      "CGAIRTELMONEY":  { operator: "AIRTEL", country: "CG", currency: "XAF" },
      "CGMOOVMONEY":    { operator: "MOOV",   country: "CG", currency: "XAF" },
      // ── Gabon (GA) — XAF ─────────────────────────────────────────────────────
      "GABMOOVMONEY":   { operator: "MOOV",   country: "GA", currency: "XAF" },
      "GABAIRTELMONEY": { operator: "AIRTEL", country: "GA", currency: "XAF" },
      "GABMTNMOMO":     { operator: "MTN",    country: "GA", currency: "XAF" },
      // ── Centrafrique (CF) — XAF ───────────────────────────────────────────────
      "CFAIRTELMONEY":  { operator: "AIRTEL", country: "CF", currency: "XAF" },
      "CFMOOVMONEY":    { operator: "MOOV",   country: "CF", currency: "XAF" },
      "CFMTNMOMO":      { operator: "MTN",    country: "CF", currency: "XAF" },
      // Confirmed by the S3P service title "ORANGE MONEY RCA".
      "RCAOM":          { operator: "ORANGE", country: "CF", currency: "XAF" },
      // ── Tchad (TD) — XAF ──────────────────────────────────────────────────────
      "TDAIRTELMONEY":  { operator: "AIRTEL", country: "TD", currency: "XAF" },
      "TDMOOVMONEY":    { operator: "MOOV",   country: "TD", currency: "XAF" },
      "TDMTNMOMO":      { operator: "MTN",    country: "TD", currency: "XAF" },
      "TCDMOOVMONEY":   { operator: "MOOV",   country: "TD", currency: "XAF" },
      // ── Sénégal (SN) — XOF ────────────────────────────────────────────────────
      "SNFREEOM":       { operator: "FREE",   country: "SN", currency: "XOF" },
      "SNORANGEMOM":    { operator: "ORANGE", country: "SN", currency: "XOF" },
      "SNWAVEMONEY":    { operator: "WAVE",   country: "SN", currency: "XOF" },
      "SNEXPRESSO":     { operator: "EXPRESSO",country:"SN", currency: "XOF" },
      // ── Côte d'Ivoire (CI) — XOF ──────────────────────────────────────────────
      "CIORANGEMOM":    { operator: "ORANGE", country: "CI", currency: "XOF" },
      "CIMTNMOMO":      { operator: "MTN",    country: "CI", currency: "XOF" },
      "MTNCI":          { operator: "MTN",    country: "CI", currency: "XOF" },
      "CIMOOVMONEY":    { operator: "MOOV",   country: "CI", currency: "XOF" },
      "CIMOVEMONEY":    { operator: "MOOV",   country: "CI", currency: "XOF" },
      "CIWAVEMONEY":    { operator: "WAVE",   country: "CI", currency: "XOF" },
      // ── RDC Congo (CD) — CDF ──────────────────────────────────────────────────
      "CDAIRTELMONEY":  { operator: "AIRTEL", country: "CD", currency: "CDF" },
      "CDORANGEMOM":    { operator: "ORANGE", country: "CD", currency: "CDF" },
      "CDMTNMOMO":      { operator: "MTN",    country: "CD", currency: "CDF" },
    };

    // The services table stores one service ID per operator/country/direction.
    // Prefer the documented direct-wallet routes instead of letting duplicate
    // Orange/Yoomee variants overwrite each other during synchronization.
    const PREFERRED_SERVICE_IDS: Record<string, number> = {
      "CM:ORANGE:DEPOSIT": 50053,
      "CM:ORANGE:WITHDRAWAL": 50052,
      "CM:YOOMEE:DEPOSIT": 100238,
      "CM:YOOMEE:WITHDRAWAL": 100237,
    };
    const SERVICE_NUMBER_UNCONFIRMED = new Set([
      "CM:YOOMEE",
      "TD:MOOV",
      "CF:ORANGE",
      "CI:MTN",
    ]);

    // Fetch CASHOUT (= DEPOSIT) and CASHIN (= WITHDRAWAL) items in parallel
    const [cashoutItems, cashinItems] = await Promise.all([
      getPayItems("CASHOUT"),
      getPayItems("CASHIN"),
    ]);

    const synced: Array<{ serviceId: number; operator: string; country: string; currency: string; type: string; merchant: string }> = [];
    const skipped: Array<{ serviceId: string; merchant: string; type: string; reason: string }> = [];

    const processItems = async (
      items: typeof cashoutItems,
      ourType: "DEPOSIT" | "WITHDRAWAL",
    ) => {
      for (const item of items) {
        const merchant = String(item.merchant ?? "").toUpperCase();
        const info = MERCHANT_MAP[merchant];
        if (!info) {
          skipped.push({ serviceId: item.serviceid, merchant, type: ourType, reason: `Merchant "${merchant}" non mappé — ajoutez-le à MERCHANT_MAP` });
          continue;
        }
        const serviceIdNum = Number(item.serviceid);
        if (!serviceIdNum) {
          skipped.push({ serviceId: item.serviceid, merchant, type: ourType, reason: "serviceid invalide" });
          continue;
        }
        const serviceKey = `${info.country}:${info.operator}:${ourType}`;
        const preferredServiceId = PREFERRED_SERVICE_IDS[serviceKey];
        if (preferredServiceId && serviceIdNum !== preferredServiceId) {
          skipped.push({
            serviceId: item.serviceid,
            merchant,
            type: ourType,
            reason: `Variante non retenue; service ID préféré: ${preferredServiceId}`,
          });
          continue;
        }
        if (SERVICE_NUMBER_UNCONFIRMED.has(`${info.country}:${info.operator}`)) {
          skipped.push({
            serviceId: item.serviceid,
            merchant,
            type: ourType,
            reason: "serviceNumber opérateur à confirmer avec Maviance avant activation",
          });
          continue;
        }
        const notes = `payItemId=${item.payItemId} amountType=${item.amountType}`;
        await db.execute(sql`
          INSERT INTO maviance_services (operator, country, currency, type, service_id, active, notes, updated_at)
          VALUES (${info.operator}, ${info.country}, ${info.currency}, ${ourType}, ${serviceIdNum}, true, ${notes}, NOW())
          ON CONFLICT (operator, country, currency, type) DO UPDATE SET
            service_id = EXCLUDED.service_id, active = true, notes = EXCLUDED.notes, updated_at = NOW()
        `);
        synced.push({ serviceId: serviceIdNum, operator: info.operator, country: info.country, currency: info.currency, type: ourType, merchant });
      }
    };

    await processItems(cashoutItems, "DEPOSIT");
    await processItems(cashinItems,  "WITHDRAWAL");

    req.log.info(
      { adminId: req.userId, synced: synced.length, skipped: skipped.length, cashout: cashoutItems.length, cashin: cashinItems.length },
      "Maviance service sync complete",
    );
    res.json({
      success: true,
      synced,
      skipped,
      total: { cashout: cashoutItems.length, cashin: cashinItems.length },
    });
  } catch (err) {
    req.log.error({ err }, "Maviance sync-services error");
    res.status(502).json({ error: "SyncFailed", message: err instanceof Error ? err.message : "Sync Maviance échoué" });
  }
});

// ─── Provider preference config ──────────────────────────────────────────────

const PAWAPAY_ALPHA2: Record<string, string> = {
  BEN: "BJ", BFA: "BF", CMR: "CM", COD: "CD", COG: "CG", CIV: "CI",
  ETH: "ET", GAB: "GA", GHA: "GH", GMB: "GM", GIN: "GN", KEN: "KE",
  LSO: "LS", MLI: "ML", MOZ: "MZ", MWI: "MW", NGA: "NG", RWA: "RW",
  SEN: "SN", SLE: "SL", TGO: "TG", TZA: "TZ", UGA: "UG", ZMB: "ZM",
};

function normalizePawaPayOperator(value: string): string {
  const normalized = value.toUpperCase().replace(/[\s-]+/g, "_");
  if (normalized.includes("ORANGE")) return "ORANGE";
  if (normalized.includes("AIRTEL")) return "AIRTEL";
  if (normalized.includes("MOOV")) return "MOOV";
  if (normalized.includes("WAVE")) return "WAVE";
  if (normalized.includes("MTN")) return "MTN";
  if (normalized.includes("VODACOM")) return "VODACOM";
  if (normalized.includes("MPESA") || normalized.includes("M_PESA")) return "MPESA";
  if (normalized.includes("AFRICELL") || normalized.includes("AFRIMONEY")) return "AFRICELL";
  if (normalized.includes("QMON") || normalized.includes("Q_MONEY")) return "QMONEY";
  if (normalized.includes("ZAMTEL")) return "ZAMTEL";
  if (normalized.includes("FREE")) return "FREE";
  if (normalized.includes("TOGOCEL") || normalized.includes("T_MONEY")) return "TOGOCEL";
  return normalized.replace(/_[A-Z]{3}$/, "");
}

function pawaPayOperationEntries(value: unknown): Array<{ operation: string; status?: string }> {
  if (Array.isArray(value)) {
    return value.map((entry) => {
      if (typeof entry === "string") return { operation: entry };
      const record = (entry ?? {}) as Record<string, unknown>;
      const operation = String(record.operationType ?? Object.keys(record)[0] ?? "");
      const details = record[operation];
      return {
        operation,
        status: typeof record.status === "string"
          ? record.status
          : details && typeof details === "object" && typeof (details as Record<string, unknown>).status === "string"
            ? String((details as Record<string, unknown>).status)
            : undefined,
      };
    });
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).map(([operation, details]) => ({
      operation,
      status: details && typeof details === "object" && typeof (details as Record<string, unknown>).status === "string"
        ? String((details as Record<string, unknown>).status)
        : undefined,
    }));
  }
  return [];
}

router.get("/pawapay/status", async (_req, res) => {
  try {
    const result = await db.execute(sql`
      SELECT
        COUNT(CASE WHEN active = true THEN 1 END) AS active_services,
        COUNT(DISTINCT CASE WHEN active = true THEN country END) AS active_countries,
        COUNT(CASE WHEN active = true AND type = 'DEPOSIT' THEN 1 END) AS deposits,
        COUNT(CASE WHEN active = true AND type = 'WITHDRAWAL' THEN 1 END) AS withdrawals,
        COUNT(CASE WHEN active = true AND type = 'REFUND' THEN 1 END) AS refunds,
        MAX(updated_at) AS last_sync_at
      FROM pawapay_services
    `);
    const row = (result.rows[0] ?? {}) as Record<string, unknown>;
    res.json({
      environment: process.env.PAWAPAY_ENV === "production" ? "production" : "sandbox",
      configured: Boolean(process.env.PAWAPAY_API_TOKEN),
      activeServices: Number(row.active_services ?? 0),
      activeCountries: Number(row.active_countries ?? 0),
      deposits: Number(row.deposits ?? 0),
      withdrawals: Number(row.withdrawals ?? 0),
      refunds: Number(row.refunds ?? 0),
      lastSyncAt: row.last_sync_at ?? null,
    });
  } catch (err) {
    res.status(500).json({
      error: "InternalError",
      message: "Impossible de lire l’état pawaPay",
      environment: process.env.PAWAPAY_ENV === "production" ? "production" : "sandbox",
      configured: Boolean(process.env.PAWAPAY_API_TOKEN),
    });
  }
});

router.get("/pawapay/services", async (_req, res) => {
  try {
    const result = await db.execute(sql`SELECT id, operator, country, currency, type, provider_code, active, notes, updated_at FROM pawapay_services ORDER BY country, operator, type`);
    res.json({ services: result.rows });
  } catch { res.status(500).json({ error: "InternalError", message: "Impossible de charger les services pawaPay" }); }
});
router.get("/pawapay/active-configuration", async (_req, res) => {
  try { res.json({ configuration: await getActiveConfiguration() }); }
  catch (err) { res.status(502).json({ error: "ProviderError", message: err instanceof Error ? err.message : "pawaPay configuration unavailable" }); }
});
router.post("/pawapay/sync-services", async (req: AuthRequest, res) => {
  try {
    const configuration = await getActiveConfiguration() as any;
    const discovered: Array<{ country: string; operator: string; currency: string; type: "DEPOSIT" | "WITHDRAWAL" | "REFUND"; providerCode: string; notes: string }> = [];
    for (const countryConfig of configuration?.countries ?? []) {
      const country = PAWAPAY_ALPHA2[String(countryConfig.country ?? "").toUpperCase()];
      if (!country) continue;
      for (const provider of countryConfig.providers ?? []) {
        const providerCode = String(provider.provider ?? provider.code ?? "");
        const operator = normalizePawaPayOperator(String(provider.displayName ?? providerCode));
        for (const currencyConfig of provider.currencies ?? []) {
          const currency = String(currencyConfig.currency ?? "").toUpperCase();
          for (const entry of pawaPayOperationEntries(currencyConfig.operationTypes)) {
            const op = entry.operation.toUpperCase();
            const type: "DEPOSIT" | "WITHDRAWAL" | "REFUND" | null = op === "PAYOUT"
              ? "WITHDRAWAL"
              : op === "REFUND"
                ? "REFUND"
                : ["DEPOSIT", "PUSH_DEPOSIT", "USSD_DEPOSIT"].includes(op) ? "DEPOSIT" : null;
            if (!type || !currency || !providerCode) continue;
            if (entry.status && entry.status.toUpperCase() !== "OPERATIONAL") continue;
            const duplicate = discovered.some((service) =>
              service.country === country &&
              service.operator === operator &&
              service.currency === currency &&
              service.type === type
            );
            if (duplicate) continue;
            discovered.push({
              country,
              operator,
              currency,
              type,
              providerCode,
              notes: String(provider.displayName ?? providerCode),
            });
          }
        }
      }
    }
    if (discovered.length === 0) {
      throw new Error("La configuration pawaPay ne contient aucun service opérationnel compatible");
    }

    // Only replace the active snapshot after the response has been parsed
    // successfully, so an upstream schema change cannot disable every route.
    await db.execute(sql`UPDATE pawapay_services SET active=false, updated_at=NOW()`);
    for (const service of discovered) {
      await db.execute(sql`
        INSERT INTO pawapay_services (operator,country,currency,type,provider_code,active,notes)
        VALUES (${service.operator},${service.country},${service.currency},${service.type},${service.providerCode},true,${service.notes})
        ON CONFLICT (operator, country, currency, type) DO UPDATE SET
          provider_code=EXCLUDED.provider_code,active=true,notes=EXCLUDED.notes,updated_at=NOW()
      `);
    }
    res.json({ success: true, synced: discovered, total: discovered.length });
  } catch (err) { req.log.error({ err }, "pawaPay service sync error"); res.status(502).json({ error: "SyncFailed", message: err instanceof Error ? err.message : "pawaPay sync failed" }); }
});
router.get("/pawapay/wallet-balance", async (_req, res) => {
  try {
    const raw = await getWalletBalances() as any;
    const rows = Array.isArray(raw) ? raw : raw.walletBalances ?? raw.balances ?? [];
    const services = await db.execute(sql`SELECT DISTINCT country, provider_code FROM pawapay_services WHERE active=true`);
    const balances = rows.map((row: any) => {
      const country = PAWAPAY_ALPHA2[String(row.country ?? row.countryCode ?? "").toUpperCase()] ?? row.country;
      return { country, countryCode: country, currency: row.currency, balance: row.balance ?? row.availableBalance ?? "0",
        activeProviders: services.rows.filter((s: any) => s.country === country).map((s: any) => s.provider_code) };
    });
    res.json({ balances });
  }
  catch (err) { res.status(502).json({ error: "ProviderError", message: err instanceof Error ? err.message : "pawaPay wallet balances unavailable" }); }
});

// POST /admin/accountpe/sync-catalog — enable the live AccountPe catalogue globally.
// Fee rows and per-account custom fees are intentionally left unchanged.
router.post("/accountpe/sync-catalog", async (req: AuthRequest, res) => {
  if (!isAccountPePayinConfigured() || !isAccountPePayoutConfigured()) {
    res.status(503).json({
      error: "ProviderNotConfigured",
      message: "AccountPe doit être configuré pour les dépôts et les retraits avant la synchronisation.",
    });
    return;
  }

  try {
    const results = await Promise.all(ACCOUNTPE_CATALOG_COUNTRY_CODES.map(async (country) => {
      try {
        const data = await getAccountPePaymentMethods(country);
        const supported = (data.payment_methods ?? []).flatMap((method) => {
          const operator = normalizeAccountPeMethodName(country, method.payment_method);
          return FEE_TABLE[country as Country]?.[operator as Operator]
            ? [{ country, operator, method: method.payment_method, currency: data.currency_code ?? CURRENCY_MAP[country as Country] }]
            : [];
        });
        const unmapped = (data.payment_methods ?? [])
          .map((method) => method.payment_method)
          .filter((method) => !supported.some((route) => route.method === method));
        return { country, supported, unmapped, error: null };
      } catch (error) {
        const unavailable = error instanceof AccountPeError &&
          error.status === 400 &&
          /not been configured|not configured/i.test(error.message);
        return {
          country,
          supported: [],
          unmapped: [],
          error: unavailable ? null : error instanceof Error ? error.message : "Réponse AccountPe indisponible",
        };
      }
    }));

    const supportedRoutes = results.flatMap((result) => result.supported);
    await db.transaction(async (tx) => {
      for (const route of supportedRoutes) {
        for (const type of ["DEPOSIT", "WITHDRAWAL"] as const) {
          await tx.execute(sql`
            INSERT INTO payment_provider_config (country, operator, type, provider, updated_at)
            VALUES (${route.country}, ${route.operator}, ${type}, 'ACCOUNTPE', NOW())
            ON CONFLICT (country, operator, type)
            DO UPDATE SET provider = EXCLUDED.provider, updated_at = NOW()
          `);
        }
        await tx.execute(sql`
          INSERT INTO global_operator_status (country, operator, active)
          VALUES (${route.country}, ${route.operator}, TRUE)
          ON CONFLICT (country, operator)
          DO UPDATE SET active = TRUE, updated_at = NOW()
        `);
      }
    });

    const failures = results.filter((result) => result.error).map((result) => ({
      country: result.country,
      message: result.error,
    }));
    const unmappedMethods = results.flatMap((result) => result.unmapped.map((method) => ({
      country: result.country,
      method,
    })));
    const unsupported = results
      .filter((result) => !result.error && result.supported.length === 0)
      .map((result) => result.country);
    req.log.info(
      { adminId: req.userId, configuredRoutes: supportedRoutes.length, failures: failures.length },
      "AccountPe live catalogue synchronized",
    );
    res.json({
      success: true,
      configuredRoutes: supportedRoutes.length,
      countries: [...new Set(supportedRoutes.map((route) => route.country))],
      unavailableCountries: unsupported,
      failures,
      unmappedMethods,
    });
  } catch (err) {
    req.log.error({ err }, "AccountPe catalogue synchronization failed");
    res.status(500).json({ error: "InternalError", message: "Impossible de synchroniser les services AccountPe." });
  }
});

// POST /admin/accountpe/activate-verified-catalog — activate the previously
// verified AccountPe snapshot without making outbound catalogue requests.
router.post("/accountpe/activate-verified-catalog", async (req: AuthRequest, res) => {
  if (!isAccountPePayinConfigured() || !isAccountPePayoutConfigured()) {
    res.status(503).json({
      error: "ProviderNotConfigured",
      message: "AccountPe doit être configuré pour les dépôts et les retraits avant l’activation.",
    });
    return;
  }

  const verifiedRoutes = Object.entries(ACCOUNTPE_VERIFIED_CATALOG).flatMap(([country, operators]) =>
    operators.map((operator) => ({ country, operator })),
  );
  const unmappedRoutes = verifiedRoutes.filter(({ country, operator }) =>
    !FEE_TABLE[country as Country]?.[operator as Operator],
  );
  if (unmappedRoutes.length > 0) {
    req.log.error({ unmappedRoutes }, "AccountPe verified catalogue contains unmapped routes");
    res.status(500).json({
      error: "InvalidVerifiedCatalog",
      message: "La liste vérifiée contient des opérateurs absents de la grille.",
    });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      for (const { country, operator } of verifiedRoutes) {
        for (const type of ["DEPOSIT", "WITHDRAWAL"] as const) {
          await tx.execute(sql`
            INSERT INTO payment_provider_config (country, operator, type, provider, updated_at)
            VALUES (${country}, ${operator}, ${type}, 'ACCOUNTPE', NOW())
            ON CONFLICT (country, operator, type)
            DO UPDATE SET provider = EXCLUDED.provider, updated_at = NOW()
          `);
        }
        await tx.execute(sql`
          INSERT INTO global_operator_status (country, operator, active, updated_at)
          VALUES (${country}, ${operator}, TRUE, NOW())
          ON CONFLICT (country, operator)
          DO UPDATE SET active = TRUE, updated_at = NOW()
        `);
      }
    });

    const countries = Object.keys(ACCOUNTPE_VERIFIED_CATALOG);
    req.log.info(
      {
        adminId: req.userId,
        verifiedCountries: countries.length,
        verifiedMethods: verifiedRoutes.length,
        configuredRoutes: verifiedRoutes.length * 2,
      },
      "AccountPe verified catalogue activated",
    );
    res.json({
      success: true,
      source: "verified_snapshot",
      verifiedOn: "2026-11-25",
      countries,
      inactiveCountries: ["GM"],
      configuredMethods: verifiedRoutes.length,
      configuredRoutes: verifiedRoutes.length * 2,
      warning: "Cette liste a été vérifiée précédemment; l’accès direct à AccountPe doit rester fonctionnel pour traiter les paiements.",
    });
  } catch (err) {
    req.log.error({ err }, "AccountPe verified catalogue activation failed");
    res.status(500).json({ error: "InternalError", message: "Impossible d’activer la liste vérifiée AccountPe." });
  }
});

// GET /admin/transaction-minimums — global minimum deposit and withdrawal amounts by currency
router.get("/transaction-minimums", async (_req, res) => {
  try {
    const minimums = await getTransactionMinimums();
    res.json({
      currencies: Object.entries(minimums).map(([currency, value]) => ({
        currency,
        minDeposit: value.deposit,
        minWithdrawal: value.withdrawal,
      })),
    });
  } catch {
    res.status(500).json({ error: "InternalError", message: "Impossible de charger les minimums par devise." });
  }
});

router.put("/transaction-minimums", async (req: AuthRequest, res) => {
  const parsed = z.object({
    currency: z.string().regex(/^[A-Z]{3,8}$/),
    minDeposit: z.number().finite().positive().max(1_000_000_000),
    minWithdrawal: z.number().finite().positive().max(1_000_000_000),
  }).superRefine((value, context) => {
    const floor = value.currency === "USDT" ? 0.01 : 1;
    if (value.minDeposit < floor) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["minDeposit"], message: `Le minimum doit être d’au moins ${floor} ${value.currency}.` });
    }
    if (value.minWithdrawal < floor) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["minWithdrawal"], message: `Le minimum doit être d’au moins ${floor} ${value.currency}.` });
    }
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ValidationError", message: "Les minimums doivent être des montants positifs valides." });
    return;
  }

  try {
    const minimums = await getTransactionMinimums();
    if (!minimums[parsed.data.currency]) {
      res.status(400).json({ error: "UnsupportedCurrency", message: "Cette devise n’est pas active dans le catalogue." });
      return;
    }
    const value = {
      deposit: parsed.data.minDeposit,
      withdrawal: parsed.data.minWithdrawal,
    };
    await db.execute(sql`
      INSERT INTO platform_config ("key", value, updated_at)
      VALUES (${transactionMinimumConfigKey(parsed.data.currency)}, ${JSON.stringify(value)}, NOW())
      ON CONFLICT ("key") DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `);
    req.log.info({ adminId: req.userId, currency: parsed.data.currency }, "Transaction minimums updated");
    res.json({
      success: true,
      currency: parsed.data.currency,
      minDeposit: parsed.data.minDeposit,
      minWithdrawal: parsed.data.minWithdrawal,
    });
  } catch (error) {
    req.log.error({ err: error, adminId: req.userId }, "Transaction minimum update failed");
    res.status(500).json({ error: "InternalError", message: "Impossible d’enregistrer ces minimums." });
  }
});

// GET /admin/operator-fees — global provider and fee settings by operator
router.get("/operator-fees", async (req: AuthRequest, res) => {
  try {
    const [feeResult, providerResult, serviceResult, statusResult, providerFeeResult] = await Promise.all([
      pgQuery<{
        country: string;
        operator: string;
        provider_fee: string;
        yook_margin: string;
        provider_fee_deposit: string | null;
        provider_fee_withdrawal: string | null;
        yook_margin_deposit: string | null;
        yook_margin_withdrawal: string | null;
      }>("SELECT country, operator, provider_fee, yook_margin, provider_fee_deposit, provider_fee_withdrawal, yook_margin_deposit, yook_margin_withdrawal FROM global_operator_fees"),
      pgQuery<{
        country: string;
        operator: string;
        type: string;
        provider: string;
      }>("SELECT country, operator, type, provider FROM payment_provider_config"),
      pgQuery<{
        provider: string;
        country: string | null;
        operator: string;
        type: string;
      }>(`
        SELECT 'PIXPAY' AS provider, country, operator, type FROM pixpay_services WHERE active = TRUE
        UNION ALL
        SELECT 'MAVIANCE' AS provider, country, operator, type FROM maviance_services WHERE active = TRUE
        UNION ALL
        SELECT 'PAWAPAY' AS provider, country, operator, type FROM pawapay_services WHERE active = TRUE
      `),
      pgQuery<{ country: string; operator: string; active: number | string }>(
        "SELECT country, operator, active FROM global_operator_status",
      ),
      pgQuery<{
        country: string;
        operator: string;
        provider: string;
        transaction_type: string;
        provider_fee: string;
      }>("SELECT country, operator, provider, transaction_type, provider_fee FROM global_provider_fees")
        .catch(() => ({ rows: [] as {
          country: string;
          operator: string;
          provider: string;
          transaction_type: string;
          provider_fee: string;
        }[] })),
    ]);
    const providerServices = [
      ...serviceResult.rows.filter((service) =>
        service.provider !== "PIXPAY" ||
        service.country === null ||
        isPixPayDocumentedRouteImplemented(
          service.country,
          service.operator,
          service.type as "DEPOSIT" | "WITHDRAWAL",
        ),
      ),
      ...(process.env["PIXPAY_ENV"] === "production"
        ? []
        : PIXPAY_DOCUMENTED_CATALOG.flatMap((entry) =>
            entry.operators.flatMap((route) => [
              ...(isPixPayDocumentedRouteImplemented(entry.country, route.operator, "DEPOSIT") &&
                getPixPayDocumentedServiceId(entry.country, route.operator, "DEPOSIT") !== null
                ? [{ provider: "PIXPAY", country: entry.country, operator: route.operator, type: "DEPOSIT" }]
                : []),
              ...(isPixPayDocumentedRouteImplemented(entry.country, route.operator, "WITHDRAWAL") &&
                getPixPayDocumentedServiceId(entry.country, route.operator, "WITHDRAWAL") !== null
                ? [{ provider: "PIXPAY", country: entry.country, operator: route.operator, type: "WITHDRAWAL" }]
                : []),
            ]),
          )),
    ];

    const savedFees = new Map(
      feeResult.rows.map((row) => [`${row.country.toUpperCase()}:${row.operator.toUpperCase()}`, row]),
    );
    const routeProviders = new Map(
      providerResult.rows.map((row) => [
        `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.type.toUpperCase()}`,
        row.provider.toUpperCase(),
      ]),
    );
    const providerFeeRates = new Map(
      providerFeeResult.rows.map((row) => [
        `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.provider.toUpperCase()}:${row.transaction_type.toUpperCase()}`,
        Number(row.provider_fee),
      ]),
    );
    const statusByOperator = new Map(
      statusResult.rows.map((row) => [
        `${row.country.toUpperCase()}:${row.operator.toUpperCase()}`,
        Number(row.active) !== 0,
      ]),
    );
    const defaultMargin = await getDefaultMargin();
    const accountPeMethodsByCountry = new Map(
      Object.entries(ACCOUNTPE_VERIFIED_CATALOG).map(([country, methods]) => [
        country,
        new Set(methods),
      ]),
    );
    const accountPePayinConfigured = isAccountPePayinConfigured();
    const accountPePayoutConfigured = isAccountPePayoutConfigured();
    const paydunyaDepositConfigured = isPaydunyaSoftPayConfigured();
    const paydunyaWithdrawalConfigured = isPaydunyaConfigured("WITHDRAWAL");
    const meSombCredentialsConfigured = isMeSombConfigured();
    const meSombCountries: string[] = await getMeSombAvailableCountries().catch((): string[] => []);
    const afribaPayRoutes = await getCurrentAfribapayRouteCatalog();
    const afribaPayRoutesByKey = new Map(
      afribaPayRoutes.map((route) => [`${route.country}:${route.operator}`, route]),
    );
    const afribaPayDepositConfigured = isAfribapayConfigured("DEPOSIT");
    const afribaPayWithdrawalConfigured = isAfribapayConfigured("WITHDRAWAL");
    // MeSomb documents country/service enums but no live route-catalog endpoint.
    // Keep route eligibility based on those enums; account-level activation is provider-side.

    const operators = Object.entries(FEE_TABLE).flatMap(([country, table]) =>
      Object.entries(table).flatMap(([operator, config]) => {
        if (!config?.DEPOSIT || !config?.WITHDRAWAL) return [];
        const key = `${country.toUpperCase()}:${operator.toUpperCase()}`;
        if (!afribaPayRoutesByKey.has(key)) return [];
        const saved = savedFees.get(key);
        const route = afribaPayRoutesByKey.get(key)!;
        const defaultProviderFor = (type: "DEPOSIT" | "WITHDRAWAL") => {
          const configuredProvider = routeProviders.get(`${key}:${type}`);
          if (configuredProvider) {
            return resolvePaymentProvider(configuredProvider, process.env["PAYMENT_PROVIDER"]);
          }
          const supported = type === "DEPOSIT" ? route.supportsPayin : route.supportsPayout;
          return supported
            ? "AFRIBAPAY" as const
            : resolvePaymentProvider(undefined, process.env["PAYMENT_PROVIDER"]);
        };
        const depositProvider = defaultProviderFor("DEPOSIT");
        const withdrawalProvider = defaultProviderFor("WITHDRAWAL");
        const availableProvidersFor = (type: "DEPOSIT" | "WITHDRAWAL") => {
          const available = ["PIXPAY", "MAVIANCE", "PAWAPAY"].filter((provider) =>
            (provider !== "PIXPAY" || isPixPayDocumentedRouteImplemented(country, operator, type)) &&
              providerServices.some((service) =>
              service.provider.toUpperCase() === provider &&
              service.operator.toUpperCase() === operator.toUpperCase() &&
              service.type.toUpperCase() === type &&
              (!service.country || service.country.toUpperCase() === country.toUpperCase()),
            ),
          );
          const accountPeConfiguredForType = type === "DEPOSIT"
            ? accountPePayinConfigured
            : accountPePayoutConfigured;
          if (
            accountPeConfiguredForType &&
            accountPeMethodsByCountry.get(country.toUpperCase())?.has(operator.toUpperCase())
          ) {
            available.push("ACCOUNTPE");
          }
          const paydunyaConfiguredForType = type === "DEPOSIT"
            ? paydunyaDepositConfigured
            : paydunyaWithdrawalConfigured;
          if (
            paydunyaConfiguredForType &&
            getPaydunyaChannel(country, operator, type)
          ) {
            available.push("PAYDUNYA");
          }
          if (
            meSombCredentialsConfigured &&
            meSombCountries.includes(country.toUpperCase()) &&
            getMeSombService(country, operator)
          ) {
            available.push("MESOMB");
          }
          const afribaPayRoute = afribaPayRoutesByKey.get(`${country.toUpperCase()}:${operator.toUpperCase()}`);
          if (
            afribaPayRoute &&
            (type === "DEPOSIT"
              ? afribaPayDepositConfigured && afribaPayRoute.supportsPayin
              : afribaPayWithdrawalConfigured && afribaPayRoute.supportsPayout)
          ) {
            available.push("AFRIBAPAY");
          }
          return available;
        };
        const availableProvidersDeposit = availableProvidersFor("DEPOSIT");
        const availableProvidersWithdrawal = availableProvidersFor("WITHDRAWAL");
        const providerFeesDeposit = Object.fromEntries(
          ACCOUNT_OPERATOR_PROVIDERS.map((provider) => [
            provider,
            resolveProviderFeeRate({
              provider,
              defaultProvider: depositProvider,
              savedProviderFee: providerFeeRates.get(`${key}:${provider}:DEPOSIT`),
              legacyProviderFee: saved ? Number(saved.provider_fee_deposit ?? saved.provider_fee) : undefined,
              fallbackProviderFee: config.DEPOSIT.rate,
            }),
          ]),
        ) as Record<AccountOperatorProvider, number>;
        const providerFeesWithdrawal = Object.fromEntries(
          ACCOUNT_OPERATOR_PROVIDERS.map((provider) => [
            provider,
            resolveProviderFeeRate({
              provider,
              defaultProvider: withdrawalProvider,
              savedProviderFee: providerFeeRates.get(`${key}:${provider}:WITHDRAWAL`),
              legacyProviderFee: saved ? Number(saved.provider_fee_withdrawal ?? saved.provider_fee) : undefined,
              fallbackProviderFee: config.WITHDRAWAL.rate,
            }),
          ]),
        ) as Record<AccountOperatorProvider, number>;
        return [{
          country: country.toUpperCase(),
          countryName: afribaPayRoutesByKey.get(key)?.countryName ?? country.toUpperCase(),
          countryFlag: afribaPayRoutesByKey.get(key)?.countryFlag ?? null,
          operator: operator.toUpperCase(),
          operatorName: afribaPayRoutesByKey.get(key)?.providerName ?? operator.toUpperCase(),
          provider: depositProvider ?? withdrawalProvider,
          providerDeposit: depositProvider,
          providerWithdrawal: withdrawalProvider,
          providerMatchesBothRoutes: depositProvider === withdrawalProvider,
          providerIsPayinOnly:
            (depositProvider === "ACCOUNTPE" || depositProvider === "PAYDUNYA" || depositProvider === "AFRIBAPAY") &&
            withdrawalProvider !== depositProvider,
          availableProvidersDeposit,
          availableProvidersWithdrawal,
          providerFeeDeposit: providerFeesDeposit[depositProvider],
          providerFeeWithdrawal: providerFeesWithdrawal[withdrawalProvider],
          providerFeesDeposit,
          providerFeesWithdrawal,
          yookMarginDeposit: saved
            ? Number(saved.yook_margin_deposit ?? saved.yook_margin)
            : defaultMargin,
          yookMarginWithdrawal: saved
            ? Number(saved.yook_margin_withdrawal ?? saved.yook_margin)
            : defaultMargin,
          enabled: statusByOperator.get(key) ?? true,
          isCustomized: !!saved,
        }];
      }),
    );

    res.json({
      operators,
      defaultMargin,
      accountPeConfigured: isAccountPeConfigured(),
      accountPePayinConfigured,
      accountPePayoutConfigured,
      paydunyaConfigured: paydunyaDepositConfigured,
      paydunyaDepositConfigured,
      paydunyaWithdrawalConfigured,
      mesombConfigured: meSombCredentialsConfigured,
      mesombCountries: meSombCountries,
      afribaPayConfigured: afribaPayDepositConfigured,
      afribaPayDepositConfigured,
      afribaPayWithdrawalConfigured,
    });
  } catch (err) {
    req.log.error({ err }, "Admin global operator fee list error");
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue Afribapay est temporairement indisponible; la grille n’a pas été filtrée avec une liste périmée.",
    });
  }
});

router.post("/operator-fees/activate-afribapay-withdrawals", async (req: AuthRequest, res) => {
  if (!isAfribapayConfigured("WITHDRAWAL")) {
    res.status(503).json({
      error: "ProviderNotConfigured",
      message: "Configurez Afribapay pour les retraits avant de changer les fournisseurs par défaut.",
    });
    return;
  }

  let routes: Awaited<ReturnType<typeof getCurrentAfribapayRouteCatalog>>;
  try {
    routes = await getCurrentAfribapayRouteCatalog();
  } catch (err) {
    req.log.error({ err }, "Afribapay withdrawal catalogue could not be loaded for default activation");
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue Afribapay ou les frais associés sont indisponibles; aucun fournisseur n’a été modifié.",
    });
    return;
  }

  if (routes.length === 0) {
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue Afribapay ne contient aucune route; aucun fournisseur n’a été modifié.",
    });
    return;
  }

  try {
    await db.transaction(async (tx) => {
      for (const route of routes) {
        await tx.execute(sql`
          INSERT INTO payment_provider_config (country, operator, type, provider, updated_at)
          VALUES (${route.country}, ${route.operator}, 'WITHDRAWAL', 'AFRIBAPAY', NOW())
          ON CONFLICT (country, operator, type)
          DO UPDATE SET provider = EXCLUDED.provider, updated_at = NOW()
        `);
      }
    });

    const countries = [...new Set(routes.map((route) => route.country))].sort();
    req.log.info(
      { adminId: req.userId, updatedRoutes: routes.length, countries: countries.length },
      "Afribapay set as the global withdrawal provider for its current catalogue",
    );
    res.json({
      success: true,
      provider: "AFRIBAPAY",
      transactionType: "WITHDRAWAL",
      updatedRoutes: routes.length,
      countries,
    });
  } catch (err) {
    req.log.error({ err }, "Afribapay withdrawal defaults could not be updated");
    res.status(500).json({
      error: "InternalError",
      message: "Impossible de définir Afribapay comme fournisseur global pour les retraits.",
    });
  }
});

// PUT /admin/operator-fees — update a shared provider fee, route margin, and global provider choice
router.put("/operator-fees", async (req: AuthRequest, res) => {
  const schema = z.object({
    country: z.string().length(2),
    operator: z.string().min(2).max(30),
    provider: z.enum(["PIXPAY", "MAVIANCE", "PAWAPAY", "ACCOUNTPE", "PAYDUNYA", "MESOMB", "AFRIBAPAY"]),
    transactionType: z.enum(["DEPOSIT", "WITHDRAWAL"]),
    providerFeePercent: z.number().min(0).max(100),
    yookMarginPercent: z.number().min(0).max(50),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ValidationError", message: "Les valeurs de frais sont invalides" });
    return;
  }

  const { country, operator, provider, transactionType, providerFeePercent, yookMarginPercent } = parsed.data;
  const normalizedCountry = country.toUpperCase();
  const normalizedOperator = operator.toUpperCase();
  const feeConfig = FEE_TABLE[normalizedCountry as Country]?.[normalizedOperator as Operator];
    if (!feeConfig?.DEPOSIT || !feeConfig?.WITHDRAWAL) {
    res.status(400).json({ error: "ValidationError", message: "Pays ou opérateur non pris en charge" });
    return;
  }

  try {
    const afribaRoute = await getAfribapayRoute(
      normalizedCountry,
      normalizedOperator,
      CURRENCY_MAP[normalizedCountry as Country] ?? "",
      transactionType,
    );
    if (!afribaRoute || (transactionType === "DEPOSIT" ? !afribaRoute.supportsPayin : !afribaRoute.supportsPayout)) {
      res.status(400).json({
        error: "UnsupportedAfribapayRoute",
        message: "Cette route n’est pas présente dans le catalogue Afribapay pour cette opération.",
      });
      return;
    }
    if (provider === "ACCOUNTPE") {
      const accountPeConfiguredForType = transactionType === "DEPOSIT"
        ? isAccountPePayinConfigured()
        : isAccountPePayoutConfigured();
      if (!accountPeConfiguredForType) {
        res.status(503).json({ error: "ProviderNotConfigured", message: `Configurez AccountPe pour les ${transactionType === "DEPOSIT" ? "dépôts" : "retraits"} avant de le sélectionner.` });
        return;
      }
      const method = await getAccountPeMethod(normalizedCountry, normalizedOperator);
      if (!method) {
        res.status(400).json({ error: "ServiceNotAvailable", message: "AccountPe ne prend pas en charge cet opérateur dans ce pays." });
        return;
      }
    }
    if (provider === "PAYDUNYA") {
      const paydunyaReady = transactionType === "DEPOSIT"
        ? isPaydunyaSoftPayConfigured()
        : isPaydunyaConfigured("WITHDRAWAL");
      if (!paydunyaReady) {
        res.status(503).json({
          error: "ProviderNotConfigured",
          message: transactionType === "DEPOSIT"
            ? "Les dépôts PayDunya SoftPay exigent les trois clés de production et PAYDUNYA_MODE=live."
            : "Configurez les trois clés PayDunya en mode production avant de sélectionner les retraits.",
        });
        return;
      }
      if (!getPaydunyaChannel(normalizedCountry, normalizedOperator, transactionType)) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "PayDunya ne documente pas cette opération pour cet opérateur et ce pays.",
        });
        return;
      }
    }
    if (provider === "MESOMB") {
      if (!isMeSombConfigured()) {
        res.status(503).json({
          error: "ProviderNotConfigured",
          message: "Configurez les clés d’application, d’accès et secrète MeSomb avant de le sélectionner.",
        });
        return;
      }
      const service = await getMeSombServiceForRoute(normalizedCountry, normalizedOperator);
      if (!service) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "MeSomb ne confirme pas ce pays ou cet opérateur pour l’application configurée.",
        });
        return;
      }
    }
    if (provider === "AFRIBAPAY") {
      if (!isAfribapayConfigured(transactionType)) {
        res.status(503).json({
          error: "ProviderNotConfigured",
          message: "Configurez les identifiants Afribapay, les URL API requises et le webhook HTTPS.",
        });
        return;
      }
      const currency = CURRENCY_MAP[normalizedCountry as Country];
      const route = currency
        ? await getAfribapayRoute(normalizedCountry, normalizedOperator, currency, transactionType)
        : null;
      if (!route || (transactionType === "DEPOSIT" ? !route.supportsPayin : !route.supportsPayout)) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "Afribapay ne confirme pas cette route pour cette opération.",
        });
        return;
      }
    }
    if (provider === "PIXPAY") {
      if (!isPixPayDocumentedRouteImplemented(normalizedCountry, normalizedOperator, transactionType)) {
        res.status(400).json({
          error: "ProviderFlowNotImplemented",
          message: "Ce flux PixPay à deux étapes nécessite un endpoint de confirmation qui n’est pas encore documenté.",
        });
        return;
      }
      let pixPayReady = isPixPayDocumentedRouteImplemented(normalizedCountry, normalizedOperator, transactionType) &&
        process.env["PIXPAY_ENV"] !== "production" &&
        getPixPayDocumentedServiceId(normalizedCountry, normalizedOperator, transactionType) !== null;
      if (!pixPayReady) {
        try {
          const currency = CURRENCY_MAP[normalizedCountry as Country];
          if (currency) {
            const result = await db.execute(sql`
              SELECT service_id FROM pixpay_services
              WHERE country = ${normalizedCountry}
                AND operator = ${normalizedOperator}
                AND currency = ${currency}
                AND type = ${transactionType}
                AND active = TRUE
                AND service_id > 0
              LIMIT 1
            `);
            pixPayReady = result.rows.length > 0;
          }
        } catch {
          pixPayReady = false;
        }
      }
      if (!pixPayReady) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "Aucun service PixPay attribué et actif pour ce pays, cet opérateur et cette opération.",
        });
        return;
      }
    }

    const providerFee = String(providerFeePercent / 100);
    const yookMargin = String(yookMarginPercent / 100);
    const defaultMargin = await getDefaultMargin();

    await db.transaction(async (tx) => {
      await tx.execute(sql`
        INSERT INTO global_provider_fees (
          country, operator, provider, transaction_type, provider_fee
        )
        VALUES (
          ${normalizedCountry}, ${normalizedOperator}, ${provider}, ${transactionType}, ${providerFee}
        )
        ON CONFLICT (country, operator, provider, transaction_type) DO UPDATE SET
          provider_fee = EXCLUDED.provider_fee,
          updated_at = NOW()
      `);

      if (transactionType === "DEPOSIT") {
        await tx.execute(sql`
          INSERT INTO global_operator_fees (
            country, operator, provider_fee, yook_margin,
            provider_fee_deposit, provider_fee_withdrawal,
            yook_margin_deposit, yook_margin_withdrawal
          )
          VALUES (
            ${normalizedCountry}, ${normalizedOperator}, ${String(feeConfig.DEPOSIT.rate)}, ${String(defaultMargin)},
            ${String(feeConfig.DEPOSIT.rate)}, ${String(feeConfig.WITHDRAWAL.rate)},
            ${yookMargin}, ${String(defaultMargin)}
          )
          ON CONFLICT (country, operator) DO UPDATE SET
            yook_margin_deposit = EXCLUDED.yook_margin_deposit,
            updated_at = NOW()
        `);
      } else {
        await tx.execute(sql`
          INSERT INTO global_operator_fees (
            country, operator, provider_fee, yook_margin,
            provider_fee_deposit, provider_fee_withdrawal,
            yook_margin_deposit, yook_margin_withdrawal
          )
          VALUES (
            ${normalizedCountry}, ${normalizedOperator}, ${String(feeConfig.DEPOSIT.rate)}, ${String(defaultMargin)},
            ${String(feeConfig.DEPOSIT.rate)}, ${String(feeConfig.WITHDRAWAL.rate)},
            ${String(defaultMargin)}, ${yookMargin}
          )
          ON CONFLICT (country, operator) DO UPDATE SET
            yook_margin_withdrawal = EXCLUDED.yook_margin_withdrawal,
            updated_at = NOW()
        `);
      }

      await tx.execute(sql`
        INSERT INTO payment_provider_config (country, operator, type, provider)
        VALUES (${normalizedCountry}, ${normalizedOperator}, ${transactionType}, ${provider})
        ON CONFLICT (country, operator, type) DO UPDATE SET provider = EXCLUDED.provider, updated_at = NOW()
      `);
    });

    req.log.info(
      { adminId: req.userId, country: normalizedCountry, operator: normalizedOperator, provider, transactionType },
      "Global operator fee and provider updated",
    );
    res.json({ success: true, message: "Frais et fournisseur globaux mis à jour" });
  } catch (err) {
    req.log.error({ err, country: normalizedCountry, operator: normalizedOperator }, "Admin update global operator fee error");
    res.status(500).json({ error: "InternalError", message: "Impossible d'enregistrer ces frais" });
  }
});

// PUT /admin/operator-status — turn an operator on/off platform-wide
router.put("/operator-status", async (req: AuthRequest, res) => {
  const schema = z.object({
    country: z.string().length(2),
    operator: z.string().min(2).max(30),
    enabled: z.boolean(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ValidationError", message: "Statut opérateur invalide" });
    return;
  }

  const country = parsed.data.country.toUpperCase();
  const operator = parsed.data.operator.toUpperCase();
  if (!FEE_TABLE[country as Country]?.[operator as Operator]) {
    res.status(400).json({ error: "ValidationError", message: "Pays ou opérateur non pris en charge" });
    return;
  }

  try {
    await pgQuery(
      `INSERT INTO global_operator_status (country, operator, active)
       VALUES ($1, $2, $3)
       ON CONFLICT (country, operator) DO UPDATE SET active = EXCLUDED.active, updated_at = NOW()`,
      [country, operator, parsed.data.enabled],
    );
    req.log.info(
      { adminId: req.userId, country, operator, enabled: parsed.data.enabled },
      "Global operator availability updated",
    );
    res.json({
      success: true,
      enabled: parsed.data.enabled,
      message: parsed.data.enabled ? "Opérateur activé" : "Opérateur désactivé",
    });
  } catch (err) {
    req.log.error({ err, country, operator }, "Admin update operator status error");
    res.status(500).json({ error: "InternalError", message: "Impossible de modifier le statut de cet opérateur" });
  }
});

// GET /admin/provider-config — list all provider preferences
router.get("/provider-config", async (_req, res) => {
  try {
    const result = await db.execute(sql`
      SELECT id, country, operator, type, provider, updated_at
      FROM payment_provider_config
      ORDER BY country, operator, type
    `);
    res.json({
      config: result.rows,
      accountPeConfigured: isAccountPeConfigured(),
      accountPePayinConfigured: isAccountPePayinConfigured(),
      accountPePayoutConfigured: isAccountPePayoutConfigured(),
      paydunyaConfigured: isPaydunyaSoftPayConfigured(),
      paydunyaDepositConfigured: isPaydunyaSoftPayConfigured(),
      paydunyaWithdrawalConfigured: isPaydunyaConfigured("WITHDRAWAL"),
      mesombConfigured: isMeSombConfigured(),
      mesombCountries: await getMeSombAvailableCountries().catch((): string[] => []),
      afribaPayConfigured: isAfribapayConfigured("DEPOSIT"),
      afribaPayDepositConfigured: isAfribapayConfigured("DEPOSIT"),
      afribaPayWithdrawalConfigured: isAfribapayConfigured("WITHDRAWAL"),
    });
  } catch (err) {
    res.status(500).json({ error: "InternalError", message: "Impossible de charger la configuration des fournisseurs" });
  }
});

// PUT /admin/provider-config — set provider for a country/operator/type route
router.put("/provider-config", async (req: AuthRequest, res) => {
  const schema = z.object({
    country:  z.string().length(2).toUpperCase(),
    operator: z.string().min(2).toUpperCase(),
    type:     z.enum(["DEPOSIT", "WITHDRAWAL"]),
    provider: z.enum(["PIXPAY", "MAVIANCE", "PAWAPAY", "ACCOUNTPE", "PAYDUNYA", "MESOMB", "AFRIBAPAY"]),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Paramètres invalides (country, operator, type, provider requis)" });
    return;
  }

  const { country, operator, type, provider } = parse.data;
  try {
    if (provider === "ACCOUNTPE") {
      const ready = type === "DEPOSIT" ? isAccountPePayinConfigured() : isAccountPePayoutConfigured();
      if (!ready) {
        res.status(503).json({
          error: "ProviderNotConfigured",
          message: type === "DEPOSIT"
            ? "Configurez la clé API, le secret du webhook d’encaissement et l’URL HTTPS publique."
            : "Configurez la clé API et le hash du webhook de retrait AccountPe.",
        });
        return;
      }
      const method = await getAccountPeMethod(country, operator);
      if (!method) {
        res.status(400).json({ error: "ServiceNotAvailable", message: "AccountPe ne prend pas en charge cet opérateur dans ce pays." });
        return;
      }
    }
    if (provider === "PAYDUNYA") {
      const paydunyaReady = type === "DEPOSIT"
        ? isPaydunyaSoftPayConfigured()
        : isPaydunyaConfigured("WITHDRAWAL");
      if (!paydunyaReady) {
        res.status(503).json({
          error: "ProviderNotConfigured",
          message: type === "DEPOSIT"
            ? "Les dépôts PayDunya SoftPay exigent les trois clés de production et PAYDUNYA_MODE=live."
            : "Configurez les trois clés PayDunya en mode production avant de sélectionner les retraits.",
        });
        return;
      }
      if (!getPaydunyaChannel(country, operator, type)) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "PayDunya ne documente pas cette opération pour cet opérateur et ce pays.",
        });
        return;
      }
    }
    if (provider === "MESOMB") {
      if (!isMeSombConfigured()) {
        res.status(503).json({
          error: "ProviderNotConfigured",
          message: "Configurez les clés d’application, d’accès et secrète MeSomb avant de le sélectionner.",
        });
        return;
      }
      const service = await getMeSombServiceForRoute(country, operator);
      if (!service) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "MeSomb ne confirme pas ce pays ou cet opérateur pour l’application configurée.",
        });
        return;
      }
    }
    if (provider === "AFRIBAPAY") {
      if (!isAfribapayConfigured(type)) {
        res.status(503).json({
          error: "ProviderNotConfigured",
          message: type === "DEPOSIT"
            ? "Configurez les identifiants Afribapay, l’URL de production et le webhook HTTPS."
            : "Configurez aussi l’URL API de retrait Afribapay.",
        });
        return;
      }
      const currency = CURRENCY_MAP[country as Country];
      const route = currency
        ? await getAfribapayRoute(country, operator, currency, type)
        : null;
      if (!route || (type === "DEPOSIT" ? !route.supportsPayin : !route.supportsPayout)) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "Afribapay ne confirme pas cette route pour cette opération.",
        });
        return;
      }
    }
    if (provider === "PIXPAY") {
      let pixPayReady = isPixPayDocumentedRouteImplemented(country, operator, type) &&
        process.env["PIXPAY_ENV"] !== "production" &&
        getPixPayDocumentedServiceId(country, operator, type) !== null;
      if (!isPixPayDocumentedRouteImplemented(country, operator, type)) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "Le flux PixPay à deux étapes n’est pas entièrement pris en charge pour cette route.",
        });
        return;
      }
      if (!pixPayReady) {
        const currency = CURRENCY_MAP[country as Country];
        if (currency) {
          const result = await db.execute(sql`
            SELECT service_id FROM pixpay_services
            WHERE operator = ${operator}
              AND currency = ${currency}
              AND type = ${type}
              AND active = TRUE
              AND service_id > 0
              AND (country = ${country} OR country IS NULL)
            ORDER BY (country IS NOT NULL) DESC
            LIMIT 1
          `);
          pixPayReady = result.rows.length > 0;
        }
      }
      if (!pixPayReady) {
        res.status(400).json({
          error: "ServiceNotAvailable",
          message: "Aucun service PixPay attribué et actif pour ce pays, cet opérateur et cette opération.",
        });
        return;
      }
    }
    await db.execute(sql`
      INSERT INTO payment_provider_config (country, operator, type, provider, updated_at)
      VALUES (${country}, ${operator}, ${type}, ${provider}, NOW())
      ON CONFLICT (country, operator, type) DO UPDATE SET provider = EXCLUDED.provider, updated_at = NOW()
    `);
    req.log.info({ adminId: req.userId, country, operator, type, provider }, "Provider config updated");
    res.json({ success: true, message: `Fournisseur pour ${operator} ${country} ${type} → ${provider}` });
  } catch (err) {
    req.log.error({ err }, "Admin update provider config error");
    res.status(500).json({ error: "InternalError", message: "Impossible de mettre à jour la configuration" });
  }
});

// DELETE /admin/provider-config — reset to default (PIXPAY)
router.delete("/provider-config", async (req: AuthRequest, res) => {
  const schema = z.object({
    country:  z.string().length(2).toUpperCase(),
    operator: z.string().min(2).toUpperCase(),
    type:     z.enum(["DEPOSIT", "WITHDRAWAL"]),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Paramètres invalides" });
    return;
  }

  const { country, operator, type } = parse.data;
  try {
    await db.execute(sql`
      DELETE FROM payment_provider_config
      WHERE country = ${country} AND operator = ${operator} AND type = ${type}
    `);
    req.log.info({ adminId: req.userId, country, operator, type }, "Provider config reset to PIXPAY (default)");
    res.json({ success: true, message: `Réinitialisé à PIXPAY pour ${operator} ${country} ${type}` });
  } catch (err) {
    res.status(500).json({ error: "InternalError", message: "Impossible de réinitialiser la configuration" });
  }
});

// GET /admin/provider-debug — diagnostic: show raw DB state for provider routing
// Visit /api/admin/provider-debug (logged in as admin) to diagnose why a provider is selected.
router.get("/provider-debug", async (_req, res) => {
  const safe = async (fn: () => Promise<any>) => {
    try { return { ok: true, data: await fn() }; }
    catch (e: unknown) { return { ok: false, error: String(e) }; }
  };

  const [configResult, mavianceResult] = await Promise.all([
    safe(() => db.execute(sql`SELECT * FROM payment_provider_config ORDER BY country, operator, type`).then((r: any) => r.rows)),
    safe(() => db.execute(sql`SELECT * FROM maviance_services ORDER BY country, operator, type`).then((r: any) => r.rows)),
  ]);

  res.json({
    env: {
      PAYMENT_PROVIDER:    process.env["PAYMENT_PROVIDER"]   ?? "(not set → DB lookup)",
      MAVIANCE_ENV:        process.env["MAVIANCE_ENV"]        ?? "(not set → staging)",
      MAVIANCE_PUBLIC_KEY: process.env["MAVIANCE_PUBLIC_KEY"] ? "SET ✓" : "NOT SET ✗",
      MAVIANCE_SECRET:     process.env["MAVIANCE_SECRET"]     ? "SET ✓" : "NOT SET ✗",
      PIXPAY_ENV:          process.env["PIXPAY_ENV"]          ?? "(not set)",
    },
    payment_provider_config: configResult,
    maviance_services:       mavianceResult,
  });
});

// ─── PixPay Services Configuration ─────────────────────────────────────────────

// GET /admin/pixpay/services — list all pixpay_services rows
router.get("/pixpay/services", async (_req, res) => {
  try {
    const result = await db.execute(sql`
      SELECT id, operator, country, currency, type, service_id, active, notes, updated_at
      FROM pixpay_services
      ORDER BY currency, country, operator, type
    `);
    res.json({
      services: result.rows,
      documentedCatalog: PIXPAY_DOCUMENTED_CATALOG,
      environment: process.env["PIXPAY_ENV"] === "production" ? "production" : "disabled",
    });
  } catch (err) {
    res.status(500).json({ error: "InternalError", message: "Impossible de charger les services PixPay" });
  }
});

// PUT /admin/pixpay/services — upsert a row (operator+country+currency+type)
router.put("/pixpay/services", async (req: AuthRequest, res) => {
  const schema = z.object({
    operator: z.string().min(2).toUpperCase(),
    country: z.string().length(2).toUpperCase().optional().nullable(),
    currency: z.enum(["XAF", "XOF", "CDF", "GMD", "GNF", "MZN", "GHS", "UGX", "ZMW", "KES", "TZS"]),
    type: z.enum(["DEPOSIT", "WITHDRAWAL"]),
    serviceId: z.number().int().min(0),
    active: z.boolean().default(true),
    notes: z.string().optional(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Paramètres invalides" });
    return;
  }

  const { operator, country, currency, type, serviceId, active, notes } = parse.data;

  if (active && country && !isPixPayDocumentedRouteImplemented(country, operator, type)) {
    res.status(400).json({
      error: "ValidationError",
      message: "Le flux PixPay de cette route doit être confirmé avant son activation.",
    });
    return;
  }

  if (active && serviceId <= 0) {
    res.status(400).json({
      error: "ValidationError",
      message: "Un ID PixPay valide est obligatoire pour activer cette route.",
    });
    return;
  }

  try {
    await db.execute(sql`
      INSERT INTO pixpay_services (operator, country, currency, type, service_id, active, notes, updated_at)
      VALUES (${operator}, ${country ?? null}, ${currency}, ${type}, ${serviceId}, ${active}, ${notes ?? null}, NOW())
      ON CONFLICT (operator, country, currency, type) DO UPDATE SET
        service_id = EXCLUDED.service_id, active = EXCLUDED.active, notes = EXCLUDED.notes, updated_at = NOW()
    `);

    req.log.info({ adminId: req.userId, operator, country, currency, type, serviceId, active }, "PixPay service upserted");
    res.json({ success: true, message: `Service PixPay ${operator} (${country ?? "global"}) ${currency} ${type} mis à jour` });
  } catch (err) {
    req.log.error({ err }, "Admin upsert pixpay service error");
    res.status(500).json({ error: "InternalError", message: "Impossible de mettre à jour le service PixPay" });
  }
});

// GET /admin/pixpay/config — list platform_config keys
router.get("/pixpay/config", async (_req, res) => {
  try {
    const result = await db.execute(sql`SELECT "key", value, updated_at FROM platform_config ORDER BY "key"`);
    res.json({ config: result.rows });
  } catch (err) {
    res.status(500).json({ error: "InternalError", message: "Impossible de charger la configuration" });
  }
});

// PUT /admin/pixpay/config — set a platform_config value
router.put("/pixpay/config", async (req: AuthRequest, res) => {
  const schema = z.object({
    key: z.string().min(1).max(100),
    value: z.string(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Paramètres invalides" });
    return;
  }

  const { key, value } = parse.data;

  try {
    await db.execute(sql`
      INSERT INTO platform_config ("key", value, updated_at)
      VALUES (${key}, ${value}, NOW())
      ON CONFLICT ("key") DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `);

    req.log.info({ adminId: req.userId, key }, "Platform config updated");
    res.json({ success: true, message: `Configuration ${key} mise à jour` });
  } catch (err) {
    req.log.error({ err }, "Admin update platform config error");
    res.status(500).json({ error: "InternalError", message: "Impossible de mettre à jour la configuration" });
  }
});

// GET /admin/margin — get current default YookPay margin
router.get("/margin", async (_req, res) => {
  try {
    const result = await db.execute(
      sql`SELECT value FROM platform_config WHERE "key" = 'default_margin' LIMIT 1`
    );
    const value = result.rows.length ? parseFloat((result.rows[0] as { value: string }).value) : 0.025;
    res.json({ margin: isNaN(value) ? 0.025 : value });
  } catch (err) {
    res.status(500).json({ error: "InternalError", message: "Impossible de charger la marge" });
  }
});

// PUT /admin/margin — update default YookPay margin
router.put("/margin", async (req: AuthRequest, res) => {
  const schema = z.object({ margin: z.number().min(0).max(0.5) });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "La marge doit être un nombre entre 0 et 50%" });
    return;
  }
  const { margin } = parse.data;
  try {
    await db.execute(sql`
      INSERT INTO platform_config ("key", value, updated_at)
      VALUES ('default_margin', ${margin.toString()}, NOW())
      ON CONFLICT ("key") DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `);
    invalidateMarginCache();
    req.log.info({ adminId: req.userId, margin }, "Default margin updated");
    res.json({ success: true, margin, message: `Marge par défaut mise à jour à ${(margin * 100).toFixed(2)}%` });
  } catch (err) {
    req.log.error({ err }, "Admin update margin error");
    res.status(500).json({ error: "InternalError", message: "Impossible de mettre à jour la marge" });
  }
});

// ── Admin Transactions ────────────────────────────────────────────────────────

// GET /admin/navigation-counts — sidebar counts for recent users and pending work
router.get("/navigation-counts", async (req: AuthRequest, res) => {
  try {
    const newUserCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [newUsers, pendingTransactions, manualWithdrawals] = await Promise.all([
      db
        .select({ total: count() })
        .from(usersTable)
        .where(and(eq(usersTable.role, "USER"), gte(usersTable.createdAt, newUserCutoff))),
      db
        .select({ total: count() })
        .from(transactionsTable)
        .where(eq(transactionsTable.status, "PENDING")),
      pgQuery<{ total: number }>(
        `SELECT COUNT(*) AS total
         FROM transactions
         WHERE type = 'WITHDRAWAL'
           AND status = 'PENDING'
           AND metadata ->> 'providerManualPending' = 'true'`,
      ),
    ]);

    res.json({
      newUsersCount: Number(newUsers[0]?.total ?? 0),
      pendingTransactionsCount: Number(pendingTransactions[0]?.total ?? 0),
      manualWithdrawalsCount: Number(manualWithdrawals.rows[0]?.total ?? 0),
    });
  } catch (err) {
    req.log.error({ err }, "Admin navigation counts error");
    res.status(500).json({ error: "InternalError", message: "Impossible de charger les compteurs du menu admin" });
  }
});

// GET /admin/transactions/pending-withdrawals-count
router.get("/transactions/pending-withdrawals-count", async (req: AuthRequest, res) => {
  try {
    const result = await pgQuery<{ total: number }>(
      "SELECT COUNT(*) AS total FROM transactions WHERE type = 'WITHDRAWAL' AND status = 'PENDING'",
    );
    res.json({ count: Number(result.rows[0]?.total ?? 0) });
  } catch (err) {
    req.log.error({ err }, "Admin pending withdrawal count error");
    res.status(500).json({ error: "InternalError", message: "Impossible de compter les retraits en attente" });
  }
});

// GET /admin/manual-withdrawals?page=1&limit=20&search=xxx
router.get("/manual-withdrawals", async (req: AuthRequest, res) => {
  const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20));
  const offset = (page - 1) * limit;
  const search = String(req.query.search ?? "").trim();
  const params: unknown[] = [];
  const searchCondition = search
    ? (() => {
        params.push(`%${search}%`);
        const idx = params.length;
        return `AND (t.reference LIKE $${idx} OR t.phone LIKE $${idx} OR u.email LIKE $${idx} OR u.name LIKE $${idx})`;
      })()
    : "";

  try {
    const where = `t.type = 'WITHDRAWAL'
      AND t.status = 'PENDING'
      AND t.metadata ->> 'providerManualPending' = 'true'
      ${searchCondition}`;
    const countResult = await pgQuery<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       WHERE ${where}`,
      params,
    );
    const total = Number(countResult.rows[0]?.total ?? 0);
    const rowParams = [...params, limit, offset];
    const rows = await pgQuery<any>(
      `SELECT t.id, t.type, t.status, t.amount, t.fee, t.net_amount,
              t.currency, t.country, t.operator, t.phone, t.reference,
              t.provider_reference, t.metadata, t.created_at, t.updated_at,
              u.id AS user_id, u.email AS user_email, u.name AS user_name
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       WHERE ${where}
       ORDER BY t.created_at ASC
       LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}`,
      rowParams,
    );
    const withdrawals = await Promise.all(rows.rows.map(async (row) => {
      const metadata = typeof row.metadata === "string"
        ? (() => {
            try { return JSON.parse(row.metadata) as Record<string, unknown>; } catch { return {}; }
          })()
        : row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
          ? row.metadata as Record<string, unknown>
          : {};
      const route = {
        country: row.country ?? null,
        operator: row.operator ?? null,
        currency: row.currency,
        phone: row.phone ?? null,
        metadata,
      };
      return {
        id: Number(row.id),
        type: row.type,
        status: row.status,
        amount: Number(row.amount),
        fee: Number(row.fee),
        netAmount: Number(row.net_amount),
        currency: row.currency,
        country: row.country ?? null,
        operator: row.operator ?? null,
        phone: row.phone ?? null,
        reference: row.reference,
        provider: typeof metadata.provider === "string" ? metadata.provider : null,
        manualReason: typeof metadata.providerManualMessage === "string"
          ? metadata.providerManualMessage
          : "Solde insuffisant du fournisseur",
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        userId: Number(row.user_id),
        userEmail: row.user_email,
        userName: row.user_name,
        availableProviders: await getAvailableManualPayoutProviders(route),
        attempts: getManualPayoutAttempts(metadata),
      };
    }));
    res.json({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      withdrawals,
    });
  } catch (err) {
    req.log.error({ err }, "Admin manual withdrawals list error");
    res.status(500).json({ error: "InternalError", message: "Impossible de charger les retraits en attente manuelle" });
  }
});

// POST /admin/manual-withdrawals/:id/retry — admin-only provider retry
router.post("/manual-withdrawals/:id/retry", async (req: AuthRequest, res) => {
  const id = Number.parseInt(String(req.params.id), 10);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "BadRequest", message: "Identifiant de retrait invalide." });
    return;
  }
  const parsed = z.object({
    provider: z.enum(["PIXPAY", "MAVIANCE", "PAWAPAY", "PAYDUNYA", "MESOMB", "AFRIBAPAY"]),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ValidationError", message: "Sélectionnez un fournisseur disponible." });
    return;
  }
  try {
    const result = await retryManualWithdrawal(id, parsed.data.provider as ManualPayoutProvider);
    res.status(result.status === "PENDING" ? 202 : 200).json(result);
  } catch (err) {
    if (err instanceof ManualPayoutRetryError) {
      res.status(err.status).json({ error: err.code, message: err.message });
      return;
    }
    req.log.error({ err, transactionId: id }, "Admin manual payout retry failed");
    res.status(500).json({ error: "InternalError", message: "Impossible de relancer le retrait." });
  }
});

// GET /admin/transactions?page=1&limit=50&status=SUCCESS&type=DEPOSIT&search=xxx
router.get("/transactions", async (req: AuthRequest, res) => {
  const page   = Math.max(1, parseInt(req.query.page  as string) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit as string) || 50);
  const offset = (page - 1) * limit;
  const status = (req.query.status as string) || "";
  const type   = (req.query.type   as string) || "";
  const search = (req.query.search as string) || "";

  const params: unknown[] = [];
  const conditions: string[] = [];

  if (status) { params.push(status); conditions.push(`t.status = $${params.length}`); }
  if (type === "EXCHANGE") {
    conditions.push(`t.metadata ->> 'exchangeType' IS NOT NULL`);
  } else if (type) {
    params.push(type);
    conditions.push(`t.type = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(`(
      t.reference LIKE $${idx}
      OR u.email LIKE $${idx}
      OR u.name LIKE $${idx}
      OR t.metadata ->> 'merchantReference' LIKE $${idx}
      OR t.metadata ->> 'merchant_reference' LIKE $${idx}
      OR t.metadata ->> 'externalReference' LIKE $${idx}
      OR t.metadata ->> 'external_reference' LIKE $${idx}
      OR t.metadata ->> 'orderId' LIKE $${idx}
      OR t.metadata ->> 'order_id' LIKE $${idx}
      OR t.metadata ->> 'orderRef' LIKE $${idx}
      OR t.metadata ->> 'order_ref' LIKE $${idx}
      OR t.metadata ->> 'orderNumber' LIKE $${idx}
      OR t.metadata ->> 'order_number' LIKE $${idx}
      OR t.metadata ->> 'invoiceId' LIKE $${idx}
      OR t.metadata ->> 'invoice_id' LIKE $${idx}
      OR t.metadata ->> 'siteReference' LIKE $${idx}
      OR t.metadata ->> 'site_reference' LIKE $${idx}
      OR t.metadata ->> 'clientReference' LIKE $${idx}
      OR t.metadata ->> 'client_reference' LIKE $${idx}
      OR t.metadata ->> 'reference' LIKE $${idx}
      OR t.metadata ->> 'ref' LIKE $${idx}
      OR t.metadata ->> 'transactionReference' LIKE $${idx}
      OR t.metadata ->> 'transaction_reference' LIKE $${idx}
      OR t.metadata ->> 'merchantTransactionId' LIKE $${idx}
      OR t.metadata ->> 'merchant_transaction_id' LIKE $${idx}
      OR t.metadata ->> 'customRef' LIKE $${idx}
      OR t.metadata ->> 'custom_ref' LIKE $${idx}
    )`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  try {
    const countRes = await pgQuery<{ total: number }>(
      `SELECT COUNT(*) AS total FROM transactions t JOIN users u ON t.user_id = u.id ${where}`,
      params
    );
    const total = Number(countRes.rows[0]?.total ?? 0);

    params.push(limit, offset);
    const rows = await pgQuery<any>(
      `SELECT t.id, t.type, t.status, t.amount, t.fee, t.net_amount,
              t.currency, t.country, t.operator, t.phone, t.reference,
              t.provider_reference, t.fee_rate, t.metadata, t.created_at, t.updated_at,
              u.id AS user_id, u.email AS user_email, u.name AS user_name
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       ${where}
       ORDER BY t.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      transactions: rows.rows.map((r) => {
        return {
          id:                r.id,
          type:              r.type,
          status:            r.status,
          amount:            parseFloat(r.amount),
          fee:               parseFloat(r.fee),
          netAmount:         parseFloat(r.net_amount),
          currency:          r.currency,
          country:           r.country,
          operator:          r.operator,
          phone:             r.phone,
          reference:         r.reference,
          providerReference: r.provider_reference ?? null,
          feeRate:           r.fee_rate ? parseFloat(r.fee_rate) : null,
          isApiPayment:      isApiPaymentMetadata(r.metadata),
          metadata:          r.metadata,
          createdAt:         r.created_at,
          updatedAt:         r.updated_at,
          userId:            r.user_id,
          userEmail:         r.user_email,
          userName:          r.user_name,
        };
      }),
    });
  } catch (err) {
    req.log.error({ err }, "Admin get transactions error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de la récupération des transactions" });
  }
});

// GET /admin/transactions/:id
router.get("/transactions/:id", async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "BadRequest", message: "ID invalide" }); return; }

  try {
    const result = await pgQuery<any>(
      `SELECT t.*, u.id AS user_id, u.account_number AS user_account_number,
              u.email AS user_email, u.name AS user_name,
              u.webhook_url AS user_webhook_url
       FROM transactions t
       JOIN users u ON t.user_id = u.id
       WHERE t.id = $1 LIMIT 1`,
      [id]
    );
    if (!result.rows[0]) { res.status(404).json({ error: "NotFound", message: "Transaction introuvable" }); return; }
    const r = result.rows[0];
    const transactionNotificationUrl = getNotificationUrl(r.metadata);
    const userWebhookUrl = r.user_webhook_url ?? null;
    res.json({
      id:                         r.id,
      type:                       r.type,
      status:                     r.status,
      amount:                     parseFloat(r.amount),
      fee:                        parseFloat(r.fee),
      netAmount:                  parseFloat(r.net_amount),
      currency:                   r.currency,
      country:                    r.country,
      operator:                   r.operator,
      phone:                      r.phone,
      reference:                  r.reference,
      providerReference:          r.provider_reference ?? null,
      feeRate:                    r.fee_rate ? parseFloat(r.fee_rate) : null,
      isApiPayment:               isApiPaymentMetadata(r.metadata),
      merchantReference:          extractMerchantSiteReference(r.metadata),
      webhookUrl:                 transactionNotificationUrl ?? userWebhookUrl,
      transactionNotificationUrl,
      userWebhookUrl,
      metadata:                   r.metadata,
      createdAt:                  r.created_at,
      updatedAt:                  r.updated_at,
      userId:                     r.user_id,
      userAccountNumber:          r.user_account_number,
      userEmail:                  r.user_email,
      userName:                   r.user_name,
    });
  } catch (err) {
    req.log.error({ err }, "Admin get transaction detail error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de la récupération" });
  }
});

// PATCH /admin/transactions/:id/status — manually set transaction status + wallet adjustment
router.patch("/transactions/:id/status", async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "BadRequest", message: "ID invalide" }); return; }

  const parse = z.object({
    status: z.enum(["SUCCESS", "PENDING", "FAILED"]),
    notes: z.string().optional(),
  }).safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "ValidationError", message: "Données invalides" }); return; }

  const { status: newStatus, notes } = parse.data;

  let failureStage = "status-update";
  try {
    let result: any;
    if (newStatus === "FAILED") {
      failureStage = "transaction-read";
      const { rows } = await pgQuery<any>(
        "SELECT id, type, status, user_id, amount, currency FROM transactions WHERE id=$1 LIMIT 1",
        [id],
      );
      const currentTx = rows[0];

      if (currentTx && currentTx.type !== "DEPOSIT" && currentTx.type !== "WITHDRAWAL") {
        res.status(400).json({
          error: "BadRequest",
          message: "Seuls dépôts et retraits peuvent être modifiés manuellement",
        });
        return;
      }
      if (currentTx?.status === newStatus) {
        res.json({ success: true, message: "Statut inchangé" });
        return;
      }

      if (currentTx?.type === "WITHDRAWAL" && currentTx.status === "PENDING") {
        const adminNotes: Record<string, unknown> = {
          adminUpdatedAt: new Date().toISOString(),
          adminId: req.userId,
          ...(notes ? { adminNote: notes } : {}),
        };

        failureStage = "withdrawal-settlement";
        const settled = await settleProviderTransaction(id, "FAILED", adminNotes);
        if (!settled) {
          const { rows: latestRows } = await pgQuery<any>(
            "SELECT status FROM transactions WHERE id=$1 LIMIT 1",
            [id],
          );
          if (latestRows[0]?.status === newStatus) {
            res.json({ success: true, message: "Statut inchangé" });
            return;
          }
          res.status(409).json({
            error: "Conflict",
            message: "Le statut a déjà été modifié par un autre acteur. Veuillez recharger la page.",
          });
          return;
        }

        result = {
          kind: "updated",
          tx: {
            id: Number(currentTx.id),
            userId: Number(currentTx.user_id),
            type: currentTx.type,
            amount: currentTx.amount,
            currency: currentTx.currency,
          },
          oldStatus: currentTx.status,
          isRectification: false,
        };
      }
    }

    if (!result) {
      failureStage = "database-transaction";
      result = await db.transaction(async (transactionDb: any) => {
      const [tx] = await transactionDb
        .select()
        .from(transactionsTable)
        .where(eq(transactionsTable.id, id))
        .limit(1)
        .for("update");

      if (!tx) return { kind: "not-found" as const };
      if (tx.type !== "DEPOSIT" && tx.type !== "WITHDRAWAL") {
        return { kind: "unsupported" as const };
      }

      const oldStatus = tx.status;
      if (oldStatus === newStatus) return { kind: "unchanged" as const };

      const meta = (tx.metadata ?? {}) as Record<string, unknown>;
      const isRectification = oldStatus !== "PENDING";
      const adminNotes: Record<string, unknown> = {
        adminUpdatedAt: new Date().toISOString(),
        adminId: req.userId,
        ...(notes ? { adminNote: notes } : {}),
        ...(isRectification ? { isRectification: true, rectifiedFrom: oldStatus } : {}),
      };

      let delta = 0;
      if (tx.type === "DEPOSIT") {
        const net = parseFloat(tx.netAmount);
        if (oldStatus !== "SUCCESS" && newStatus === "SUCCESS") delta = +net;
        if (oldStatus === "SUCCESS" && newStatus !== "SUCCESS") delta = -net;
      } else {
        // walletDebit is stored in metadata at initiation; fall back to amount.
        const walletDebit = typeof meta.walletDebit === "number" ? meta.walletDebit : parseFloat(tx.amount);
        const wasFailed = oldStatus === "FAILED" || oldStatus === "EXPIRED";
        const isFailed = newStatus === "FAILED";
        if (!wasFailed && isFailed) delta = +walletDebit;
        if (wasFailed && !isFailed) delta = -walletDebit;
      }

      let wallet: typeof walletsTable.$inferSelect | undefined;
      if (delta !== 0) {
        const currency = tx.currency.toUpperCase();
        const country = currency === "USDT" ? "ZZ" : tx.country?.toUpperCase();
        if (!country) throw new Error("A country is required for a fiat wallet");

        await insertIfAbsent(
          transactionDb,
          walletsTable,
          { userId: tx.userId, currency, country, balance: "0", lockedBalance: "0" },
          [walletsTable.userId, walletsTable.currency, walletsTable.country],
        );
        [wallet] = await transactionDb
          .select()
          .from(walletsTable)
          .where(and(
            eq(walletsTable.userId, tx.userId),
            eq(walletsTable.currency, currency),
            eq(walletsTable.country, country),
          ))
          .limit(1)
          .for("update");
        if (!wallet) throw new Error("Unable to load the transaction wallet");
      }

      const updateResult = await transactionDb
        .update(transactionsTable)
        .set({
          status: newStatus,
          metadata: { ...meta, ...adminNotes },
          updatedAt: new Date(),
        })
        .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, oldStatus)));

      if (affectedRows(updateResult) === 0) {
        throw Object.assign(new Error("Transaction status changed before it could be updated"), {
          code: "ADMIN_TRANSACTION_STATUS_CONFLICT",
        });
      }

      if (delta !== 0 && wallet) {
        const newBalance = Math.max(0, parseFloat(wallet.balance) + delta);
        await transactionDb
          .update(walletsTable)
          .set({ balance: newBalance.toString(), updatedAt: new Date() })
          .where(eq(walletsTable.id, wallet.id));
      }

      return { kind: "updated" as const, tx, oldStatus, isRectification };
      });
    }

    if (result.kind === "not-found") {
      res.status(404).json({ error: "NotFound", message: "Transaction introuvable" });
      return;
    }
    if (result.kind === "unsupported") {
      res.status(400).json({ error: "BadRequest", message: "Seuls dépôts et retraits peuvent être modifiés manuellement" });
      return;
    }
    if (result.kind === "unchanged") {
      res.json({ success: true, message: "Statut inchangé" });
      return;
    }
    const { tx, oldStatus, isRectification } = result;

    // ── Notification for the user ───────────────────────────────────────────
    const typeLabel = tx.type === "DEPOSIT" ? "Dépôt" : "Retrait";
    const statusLabel = newStatus === "SUCCESS" ? "réussi" : newStatus === "FAILED" ? "échoué" : "en attente";
    const amtStr = parseFloat(tx.amount).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " " + tx.currency;
    const notifTitle = isRectification
      ? `Rectification — ${typeLabel} ${amtStr}`
      : `${typeLabel} ${amtStr} mis à jour`;
    const notifBody = isRectification
      ? `Votre ${typeLabel.toLowerCase()} de ${amtStr} a été rectifié. Nouveau statut : ${statusLabel}.${notes ? " Note : " + notes : ""}`
      : `Votre ${typeLabel.toLowerCase()} de ${amtStr} est maintenant ${statusLabel}.`;

    try {
      await pgQuery(
        `INSERT INTO notifications (user_id, type, title, body, transaction_id, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [tx.userId, tx.type, notifTitle, notifBody, tx.id],
      );
    } catch (notifErr) {
      req.log.warn({ notifErr, txId: id }, "Failed to insert rectification notification — non-fatal");
    }

    await createAdminNotification(
      tx.type === "DEPOSIT" ? "DEPOSIT" : "WITHDRAWAL",
      `${typeLabel} ${statusLabel}`,
      `Compte #${tx.userId} · ${amtStr} · transaction #${tx.id}.`,
      tx.id,
    );
    req.log.info({ adminId: req.userId, txId: id, oldStatus, newStatus, isRectification }, "Admin transaction status override");
    res.json({ success: true, message: "Statut mis à jour" });
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "ADMIN_TRANSACTION_STATUS_CONFLICT") {
      res.status(409).json({ error: "Conflict", message: "Le statut a déjà été modifié par un autre acteur. Veuillez recharger la page." });
      return;
    }
    const errorCode = err && typeof err === "object" && "code" in err
      ? String(err.code).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48)
      : "unknown";
    const errorName = err instanceof Error
      ? err.name.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48)
      : "UnknownError";
    req.log.error({ err }, `Admin patch transaction status error (stage=${failureStage}, type=${errorName}, code=${errorCode})`);
    res.status(500).json({ error: "InternalError", message: "Erreur lors de la mise à jour" });
  }
});

// ── Exchange Requests (USDT → Fiat) ─────────────────────────────────────────
// GET /admin/exchanges — list pending exchange requests
router.get("/exchanges", async (req: AuthRequest, res) => {
  try {
    const result = await db.execute(sql`
      SELECT ce.*, u.email AS user_email, u.name AS user_name, t.country AS target_country
      FROM crypto_exchanges ce
      JOIN users u ON u.id = ce.user_id
      LEFT JOIN transactions t ON t.id = ce.tx_step2_id
      ORDER BY ce.created_at DESC
      LIMIT 100
    `);
    res.json(result.rows.map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      userEmail: r.user_email,
      userName: r.user_name,
      fromCurrency: r.from_currency,
      toCurrency: r.to_currency,
      toCountry: r.target_country ?? null,
      fromAmount: parseFloat(r.from_amount),
      usdtAmount: parseFloat(r.usdt_amount),
      toAmount: r.to_amount ? parseFloat(r.to_amount) : null,
      exchangeRate: parseFloat(r.exchange_rate),
      feeAmount: parseFloat(r.fee_amount),
      status: r.status,
      txStep1Id: r.tx_step1_id,
      txStep2Id: r.tx_step2_id,
      adminNotes: r.admin_notes,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })));
  } catch (err) {
    req.log.error({ err }, "Admin exchanges list error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de la récupération des échanges" });
  }
});

// PATCH /admin/exchanges/:id/approve — approve a USDT→fiat exchange request
router.patch("/exchanges/:id/approve", async (req: AuthRequest, res) => {
  const parsedId = positiveAdminIdSchema.safeParse(req.params.id);
  const body = approveExchangeBodySchema.safeParse(req.body);
  if (!parsedId.success || !body.success) {
    res.status(400).json({ error: "ValidationError", message: "Identifiant ou montant invalide." });
    return;
  }
  const id = parsedId.data;
  const { notes, finalAmount } = body.data;

  try {
    const result = await db.execute(sql`
      SELECT ce.*, t.net_amount, t.currency, t.phone, t.user_id, t.metadata, t.country AS target_country
      FROM crypto_exchanges ce
      LEFT JOIN transactions t ON t.id = ce.tx_step2_id
      WHERE ce.id = ${id} AND ce.status = 'PENDING_ADMIN'
      LIMIT 1
    `);

    if (!result.rows[0]) {
      res.status(404).json({ error: "NotFound", message: "Demande d'échange introuvable ou déjà traitée" });
      return;
    }

    const ex = result.rows[0] as any;

    // Use current admin rate (if set) to recalculate the fiat amount
    // net_usdt = gross - fee (already taken at step2 creation)
    const netUsdt = parseFloat(ex.usdt_amount) - parseFloat(ex.fee_amount ?? "0");
    const currentRate = await getEffectiveRate("USDT", ex.to_currency);
    const confirmedAmount = finalAmount ?? parseFloat((netUsdt * currentRate).toFixed(2));

    // Credit fiat wallet
    const legacyCountryByCurrency: Record<string, string> = { XAF: "CM", XOF: "SN", CDF: "CD" };
    const targetCountry = ex.target_country ?? legacyCountryByCurrency[ex.to_currency] ?? null;
    const [fiatWallet] = targetCountry ? await db
      .select()
      .from(walletsTable)
      .where(and(
        eq(walletsTable.userId, ex.user_id),
        eq(walletsTable.currency, ex.to_currency),
        eq(walletsTable.country, targetCountry),
      ))
      .limit(1) : [];

    if (!fiatWallet) {
      res.status(409).json({ error: "WalletNotFound", message: `Portefeuille de destination ${targetCountry ?? ex.to_currency} introuvable; les fonds USDT restent verrouillés.` });
      return;
    }
    await db.update(walletsTable).set({
      balance: (parseFloat(fiatWallet.balance) + confirmedAmount).toFixed(2),
      updatedAt: new Date(),
    }).where(eq(walletsTable.id, fiatWallet.id));

    // Deduct USDT from balance + unlock
    await db.execute(sql`
      UPDATE wallets SET
        balance = balance - ${ex.usdt_amount},
        locked_balance = GREATEST(0, locked_balance - ${ex.usdt_amount}),
        updated_at = NOW()
      WHERE user_id = ${ex.user_id} AND currency = 'USDT'
    `);

    // Update crypto_exchange record
    await db.execute(sql`
      UPDATE crypto_exchanges
      SET status = 'COMPLETED', to_amount = ${confirmedAmount}, admin_notes = ${notes ?? null}, updated_at = NOW()
      WHERE id = ${id}
    `);

    // Update transaction status
    if (ex.tx_step2_id) {
      await db.update(transactionsTable).set({
        status: "SUCCESS",
        netAmount: confirmedAmount.toFixed(2),
        metadata: {
          ...((typeof ex.metadata === "object" ? ex.metadata : {}) as object),
          approvedAt: new Date().toISOString(),
          adminNotes: notes,
          finalAmount: confirmedAmount,
        },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, ex.tx_step2_id));
    }

    await createNotification(
      Number(ex.user_id),
      "EXCHANGE",
      "Échange confirmé",
      `${confirmedAmount.toLocaleString("fr-FR")} ${targetCountry}.${ex.to_currency} ont été crédités sur votre portefeuille.`,
      ex.tx_step2_id ? Number(ex.tx_step2_id) : null,
    );
    await createAdminNotification(
      "EXCHANGE",
      "Conversion terminée",
      `Compte #${Number(ex.user_id)} · ${confirmedAmount.toLocaleString("fr-FR")} ${ex.to_currency} crédités · demande #${id}.`,
      ex.tx_step2_id ? Number(ex.tx_step2_id) : null,
    );
    res.json({ success: true, message: `Échange approuvé — ${confirmedAmount} ${targetCountry}.${ex.to_currency} crédités.` });
  } catch (err) {
    req.log.error({ err, id }, "Admin approve exchange error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de l'approbation" });
  }
});

// PATCH /admin/exchanges/:id/reject — reject a USDT→fiat exchange request
router.patch("/exchanges/:id/reject", async (req: AuthRequest, res) => {
  const parsedId = positiveAdminIdSchema.safeParse(req.params.id);
  const body = rejectExchangeBodySchema.safeParse(req.body);
  if (!parsedId.success || !body.success) {
    res.status(400).json({ error: "ValidationError", message: "Identifiant ou motif invalide." });
    return;
  }
  const id = parsedId.data;
  const { notes } = body.data;

  try {
    const result = await db.execute(sql`
      SELECT ce.*, t.user_id
      FROM crypto_exchanges ce
      LEFT JOIN transactions t ON t.id = ce.tx_step2_id
      WHERE ce.id = ${id} AND ce.status = 'PENDING_ADMIN'
      LIMIT 1
    `);

    if (!result.rows[0]) {
      res.status(404).json({ error: "NotFound", message: "Demande introuvable ou déjà traitée" });
      return;
    }

    const ex = result.rows[0] as any;

    // Unlock USDT (refund)
    await db.execute(sql`
      UPDATE wallets SET
        locked_balance = GREATEST(0, locked_balance - ${ex.usdt_amount}),
        updated_at = NOW()
      WHERE user_id = ${ex.user_id} AND currency = 'USDT'
    `);

    // Update crypto_exchange
    await db.execute(sql`
      UPDATE crypto_exchanges
      SET status = 'REJECTED', admin_notes = ${notes ?? null}, updated_at = NOW()
      WHERE id = ${id}
    `);

    // Update transaction
    if (ex.tx_step2_id) {
      await db.update(transactionsTable).set({
        status: "FAILED",
        metadata: {
          rejectedAt: new Date().toISOString(),
          adminNotes: notes,
        },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, ex.tx_step2_id));
    }

    await createNotification(
      Number(ex.user_id),
      "EXCHANGE",
      "Demande d’échange refusée",
      "Votre demande d’échange a été refusée. Les USDT réservés ont été débloqués.",
      ex.tx_step2_id ? Number(ex.tx_step2_id) : null,
    );
    await createAdminNotification(
      "EXCHANGE",
      "Conversion refusée",
      `Compte #${Number(ex.user_id)} · demande #${id}.`,
      ex.tx_step2_id ? Number(ex.tx_step2_id) : null,
    );
    res.json({ success: true, message: "Demande d'échange rejetée — USDT déverrouillé." });
  } catch (err) {
    req.log.error({ err, id }, "Admin reject exchange error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors du rejet" });
  }
});

// ─── USDT Exchange Rates ────────────────────────────────────────────────────

// GET /admin/usdt-rates — get all admin-defined USDT exchange rates
router.get("/usdt-rates", async (req: AuthRequest, res) => {
  try {
    const rates = await getAllUsdtRates();
    rates[EXCHANGE_MINIMUM_XAF_KEY] = await getMinimumExchangeXaf();
    res.json({ rates });
  } catch (err) {
    req.log.error({ err }, "Admin get usdt-rates error");
    res.status(500).json({ error: "InternalError", message: "Impossible de récupérer les taux" });
  }
});

// PUT /admin/usdt-rates/:pair — set rate for a USDT pair (0 = use live rate)
router.put("/usdt-rates/:pair", async (req: AuthRequest, res) => {
  const pair = String(req.params.pair);
  if (!(USDT_PAIRS as readonly string[]).includes(pair)) {
    res.status(400).json({ error: "ValidationError", message: `Paire invalide. Valides: ${USDT_PAIRS.join(", ")}` });
    return;
  }
  const schema = pair === EXCHANGE_MINIMUM_XAF_KEY
    ? z.object({
        rate: z.number().int("Le minimum doit être un nombre entier.").min(1, "Le minimum doit être supérieur à 0.").max(999_999_999_999),
      })
    : z.object({ rate: z.number().min(0, "Taux doit être ≥ 0") });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Paramètres invalides" });
    return;
  }
  try {
    await setUsdtRate(pair, parse.data.rate);
    req.log.info({ adminId: req.userId, pair, rate: parse.data.rate }, "USDT rate updated by admin");
    const message = pair === EXCHANGE_MINIMUM_XAF_KEY
      ? "Montant minimum d’échange mis à jour"
      : `Taux ${pair} mis à jour (0 = taux marché)`;
    res.json({ success: true, pair, rate: parse.data.rate, message });
  } catch (err) {
    req.log.error({ err }, "Admin set usdt-rate error");
    res.status(500).json({ error: "InternalError", message: "Impossible de mettre à jour le taux" });
  }
});

// ── Support Links ─────────────────────────────────────────────────────────────
router.get("/support-links", async (_req, res) => {
  try {
    const r = await pgQuery<any>("SELECT whatsapp_url, facebook_url, telegram_url, phone_url FROM support_links WHERE id = 1");
    res.json(r.rows[0] ?? { whatsapp_url: "", facebook_url: "", telegram_url: "", phone_url: "" });
  } catch (err) {
    res.status(500).json({ error: "InternalError" });
  }
});

router.put("/support-links", async (req: AuthRequest, res) => {
  const schema = z.object({
    whatsapp_url: z.string().trim().max(500).default("")
      .refine((value) => isSafeSupportLink("whatsapp_url", value), "Lien WhatsApp HTTPS invalide."),
    facebook_url: z.string().trim().max(500).default("")
      .refine((value) => isSafeSupportLink("facebook_url", value), "Lien Facebook HTTPS invalide."),
    telegram_url: z.string().trim().max(500).default("")
      .refine((value) => isSafeSupportLink("telegram_url", value), "Lien Telegram HTTPS invalide."),
    phone_url: z.string().trim().max(500).default("")
      .refine((value) => isSafeSupportLink("phone_url", value), "Lien téléphone invalide."),
  }).strict();
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "ValidationError" }); return; }
  try {
    await pgQuery(
      `UPDATE support_links SET whatsapp_url=$1, facebook_url=$2, telegram_url=$3, phone_url=$4, updated_at=NOW() WHERE id=1`,
      [parse.data.whatsapp_url, parse.data.facebook_url, parse.data.telegram_url, parse.data.phone_url]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "InternalError" });
  }
});

// ── Per-user USDT fees ────────────────────────────────────────────────────────
// Stored in user_fees table:
//   DEPOSIT  → country='USDT', operator='IZICHANGE'
//   WITHDRAWAL → country='USDT', operator='CRYPTO'
const USDT_COUNTRY = "USDT";
const USDT_OP_DEPOSIT = "IZICHANGE";
const USDT_OP_WITHDRAW = "CRYPTO";

// GET /admin/users/:id/usdt-fees
router.get("/users/:id/usdt-fees", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) { res.status(400).json({ error: "ValidationError", message: "Invalid user ID" }); return; }
  try {
    const rows = await db.select().from(userFeesTable).where(
      and(eq(userFeesTable.userId, userId), eq(userFeesTable.country, USDT_COUNTRY))
    );
    const deposit = rows.find((r) => r.operator === USDT_OP_DEPOSIT && r.transactionType === "DEPOSIT");
    const withdraw = rows.find((r) => r.operator === USDT_OP_WITHDRAW && r.transactionType === "WITHDRAWAL");
    res.json({
      depositRate:  deposit  ? parseFloat(deposit.rate)  : null,
      withdrawRate: withdraw ? parseFloat(withdraw.rate) : null,
      depositDefault:  0.02,
      withdrawDefault: 0.02,
    });
  } catch (err) {
    res.status(500).json({ error: "InternalError" });
  }
});

// PUT /admin/users/:id/usdt-fees
router.put("/users/:id/usdt-fees", async (req: AuthRequest, res) => {
  const userId = parseInt(String(req.params.id), 10);
  if (isNaN(userId)) { res.status(400).json({ error: "ValidationError", message: "Invalid user ID" }); return; }

  const schema = z.object({
    depositRate:  z.number().min(0).max(1).nullable().optional(),
    withdrawRate: z.number().min(0).max(1).nullable().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "ValidationError", message: "Données invalides" }); return; }

  const { depositRate, withdrawRate } = parse.data;

  async function upsertUsdtFee(operator: string, txType: string, rate: number | null | undefined) {
    if (rate === undefined) return;
    if (rate === null) {
      // delete custom override
      await db.delete(userFeesTable).where(and(
        eq(userFeesTable.userId, userId),
        eq(userFeesTable.country, USDT_COUNTRY),
        eq(userFeesTable.operator, operator),
        eq(userFeesTable.transactionType, txType),
      ));
      return;
    }
    const existing = await db.select({ id: userFeesTable.id }).from(userFeesTable).where(and(
      eq(userFeesTable.userId, userId),
      eq(userFeesTable.country, USDT_COUNTRY),
      eq(userFeesTable.operator, operator),
      eq(userFeesTable.transactionType, txType),
    )).limit(1);
    if (existing.length > 0) {
      await db.update(userFeesTable).set({ rate: String(rate), updatedAt: new Date() }).where(eq(userFeesTable.id, existing[0].id));
    } else {
      await db.insert(userFeesTable).values({ userId, country: USDT_COUNTRY, operator, transactionType: txType, rate: String(rate), minFee: 0, maxFee: null });
    }
  }

  try {
    await upsertUsdtFee(USDT_OP_DEPOSIT, "DEPOSIT", depositRate);
    await upsertUsdtFee(USDT_OP_WITHDRAW, "WITHDRAWAL", withdrawRate);
    res.json({ success: true, message: "Frais USDT mis à jour" });
  } catch (err) {
    req.log.error({ err }, "Admin set USDT fee error");
    res.status(500).json({ error: "InternalError" });
  }
});

// GET /admin/env-check — vérifie quelles clés API sont détectées (sans révéler les valeurs)
router.get("/env-check", (req: AuthRequest, res) => {
  function maskKey(val: string | undefined): { set: boolean; hint: string } {
    if (!val || !val.trim()) return { set: false, hint: "—" };
    return { set: true, hint: "Configuré" };
  }

  const keys = [
    { name: "SESSION_SECRET",         value: process.env.SESSION_SECRET,         required: true  },
    { name: "TURNSTILE_SECRET_KEY",   value: process.env.TURNSTILE_SECRET_KEY,   required: true  },
    { name: "SUPABASE_DATABASE_URL",  value: process.env.SUPABASE_DATABASE_URL,  required: false },
    { name: "DATABASE_URL",           value: process.env.DATABASE_URL,           required: false },
    { name: "PIXPAY_API_KEY_XAF",     value: process.env.PIXPAY_API_KEY_XAF,     required: false },
    { name: "PIXPAY_API_KEY_XOF",     value: process.env.PIXPAY_API_KEY_XOF,     required: false },
    { name: "PIXPAY_API_KEY_CDF",     value: process.env.PIXPAY_API_KEY_CDF,     required: false },
    { name: "PIXPAY_API_KEY",         value: process.env.PIXPAY_API_KEY,         required: false },
    { name: "PIXPAY_ENV",             value: process.env.PIXPAY_ENV,             required: false },
    { name: "MAVIANCE_PUBLIC_KEY",    value: process.env.MAVIANCE_PUBLIC_KEY,    required: false },
    { name: "MAVIANCE_SECRET",        value: process.env.MAVIANCE_SECRET,        required: false },
    { name: "MAVIANCE_ENV",           value: process.env.MAVIANCE_ENV,           required: false },
    { name: "MAVIANCE_IPN_BASE_URL",  value: process.env.MAVIANCE_IPN_BASE_URL,  required: false },
    { name: "PAWAPAY_API_TOKEN",      value: process.env.PAWAPAY_API_TOKEN,      required: false },
    { name: "PAWAPAY_ENV",            value: process.env.PAWAPAY_ENV,            required: false },
    { name: "PIXPAY_IPN_BASE_URL",    value: process.env.PIXPAY_IPN_BASE_URL,    required: false },
    { name: "IZIPAY_API_KEY",         value: process.env.IZIPAY_API_KEY,         required: false },
    { name: "IZIPAY_API_KEY_SANDBOX", value: process.env.IZIPAY_API_KEY_SANDBOX, required: false },
    { name: "IZIPAY_ALLOW_LIVE_IN_DEVELOPMENT", value: process.env.IZIPAY_ALLOW_LIVE_IN_DEVELOPMENT, required: false },
    { name: "IZIPAY_WEBHOOK_SECRET",  value: process.env.IZIPAY_WEBHOOK_SECRET,  required: false },
    { name: "IZIPAY_API_BASE_URL",    value: process.env.IZIPAY_API_BASE_URL,    required: false },
    { name: "APP_URL",                value: process.env.APP_URL,                required: false },
    { name: "PORT",                   value: process.env.PORT,                   required: false },
    { name: "NODE_ENV",               value: process.env.NODE_ENV,               required: false },
  ];

  const result = keys.map(({ name, value, required }) => {
    const { set, hint } = maskKey(value);
    // Detect common mistakes: spaces inside value
    const hasLeadingTrailingSpace = value !== undefined && value !== value.trim();
    const hasInternalSpace = value !== undefined && value.trim().includes(" ");
    const warnings: string[] = [];
    if (hasLeadingTrailingSpace) warnings.push("espace en début/fin de valeur");
    if (hasInternalSpace) warnings.push("espace à l'intérieur de la valeur ⚠️");
    return { name, set, hint, required, warnings };
  });

  req.log.info({ check: result.map(r => ({ name: r.name, set: r.set })) }, "Admin env-check");

  const mavianceReady = Boolean(
    process.env.MAVIANCE_PUBLIC_KEY?.trim() && process.env.MAVIANCE_SECRET?.trim()
  );
  const mavianceBaseUrl = process.env.MAVIANCE_ENV === "production"
    ? "https://s3pv2cm.smobilpay.com/v2"
    : "https://s3p.smobilpay.staging.maviance.info/v2";
  const productionIziPayKey = process.env.IZIPAY_API_KEY?.trim() ?? "";
  const allowLiveInDevelopment = process.env.NODE_ENV !== "production"
    && process.env.IZIPAY_ALLOW_LIVE_IN_DEVELOPMENT === "true";
  const izipayApiKey = process.env.NODE_ENV === "production"
    ? productionIziPayKey
    : process.env.IZIPAY_API_KEY_SANDBOX?.trim()
      || (productionIziPayKey.startsWith("sk_test_") ? productionIziPayKey : allowLiveInDevelopment ? productionIziPayKey : "");
  const izipayReady = /^sk_(live|test)_[a-f0-9]{64}$/i.test(izipayApiKey);
  const izipayMode = izipayReady ? (izipayApiKey.startsWith("sk_test_") ? "sandbox" : "production") : "non configuré";

  res.json({
    timestamp: new Date().toISOString(),
    nodeEnv: process.env.NODE_ENV ?? "non défini",
    pixpayEnv: process.env.PIXPAY_ENV ?? "non défini (PixPay désactivé)",
    mavianceEnv: process.env.MAVIANCE_ENV ?? "staging (défaut)",
    izipayEnv: izipayMode,
    providers: {
      izichange: {
        ready: izipayReady,
        apiKeySet: Boolean(izipayApiKey),
        liveKeyEnabledInDevelopment: allowLiveInDevelopment && izipayApiKey.startsWith("sk_live_"),
        webhookSecretSet: Boolean(process.env.IZIPAY_WEBHOOK_SECRET?.trim()),
        apiBaseUrl: process.env.IZIPAY_API_BASE_URL ?? (izipayMode === "sandbox"
          ? "https://api.sandbox-pay.izichange.com"
          : "https://api.pay.izichange.com"),
        webhookPath: "/api/izipay/webhook",
      },
      maviance: {
        ready: mavianceReady,
        publicKeySet: Boolean(process.env.MAVIANCE_PUBLIC_KEY?.trim()),
        secretSet: Boolean(process.env.MAVIANCE_SECRET?.trim()),
        baseUrl: mavianceBaseUrl,
        callbackUrl: process.env.MAVIANCE_IPN_BASE_URL
          ? `${process.env.MAVIANCE_IPN_BASE_URL}/api/ipn/maviance`
          : null,
      },
      pixpay: {
        callbackUrl: process.env.PIXPAY_IPN_BASE_URL
          ? `${process.env.PIXPAY_IPN_BASE_URL}/api/ipn/pixpay`
          : null,
      },
    },
    keys: result,
  });
});

export default router;

