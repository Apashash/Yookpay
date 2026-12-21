import { Router, type Response } from "express";
import { db, pgQuery, insertAndSelect } from "@workspace/db";
import { apiKeysTable, userFeesTable, transactionsTable, walletsTable, usersTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { affectedRows } from "../lib/dbResult";
import { createHash, randomUUID } from "crypto";
import { z } from "zod";
import { logger } from "../lib/logger";
import { getMissingVerification, verificationRequiredError } from "../middlewares/verificationMiddleware";
import { merchantApiRateLimit } from "../middlewares/rateLimitMiddleware";
import {
  calculateFeeWithRate,
  includeTaxInMerchantFee,
  FEE_TABLE,
  generateReference,
  CURRENCY_MAP,
  type Country,
  type Operator,
  type TransactionType,
} from "../services/feeService";
import { callPixPayAirtime, getOperatorFlow } from "../lib/pixpay";
import {
  getPixPayDocumentedServiceId,
  isPixPayDocumentedRouteImplemented,
} from "../lib/pixpay-catalog";
import { getOrCreateWallet } from "../lib/wallets";
import {
  initiateDeposit as mavInitDeposit,
  initiateWithdrawal as mavInitWithdrawal,
  normalizeMaviancePhone,
  getMavianceServiceNumber,
  isMavianceFailed,
} from "../lib/maviance";
import {
  initiateDeposit as pawaDeposit,
  initiatePayout as pawaPayout,
  normalizePawaPayPhone,
  pawaFinalStatus,
  pawaResultStatus,
} from "../lib/pawapay";
import {
  getGlobalOperatorFeeBreakdown,
  isGlobalOperatorEnabled,
  resolveProviderFeeRate,
} from "../lib/globalOperatorFees";
import { getDefaultMargin } from "../lib/marginCache";
import { reserveWithdrawal, settleProviderTransaction } from "../lib/walletSettlement";
import {
  accountPePayoutFinalStatus,
  AccountPeError,
  createAccountPePayout,
  createAccountPePaymentRequest,
  getAccountPeMethod,
  isAccountPePayoutConfigured,
  normalizeAccountPeMobile,
} from "../lib/accountpe";
import {
  createPaydunyaDisbursement,
  getPaydunyaChannel,
  isPaydunyaConfigured,
  isPaydunyaSoftPayConfigured,
  normalizePaydunyaPhone,
  paydunyaSoftPayRequiresOtp,
  PaydunyaApiError,
  submitPaydunyaDisbursement,
} from "../lib/paydunya";
import {
  markPaydunyaTransactionFailed,
  reconcilePaydunyaTransaction,
  startPaydunyaDeposit,
} from "../lib/paydunyaSettlement";
import {
  createMeSombCollect,
  createMeSombPayout,
  getMeSombServiceForRoute,
  isMeSombConfigured,
  isMeSombDefinitiveFailure,
  MeSombApiError,
  type MeSombService,
} from "../lib/mesomb";
import {
  getMeSombSettlementAmountDiagnostic,
  getMeSombSettlementFailureCode,
  getSafeMeSombLogReference,
} from "../lib/mesombSettlementErrors";
import { settleMeSombTransaction } from "../lib/mesombSettlement";
import {
  afribapaySubmissionFailureMetadata,
  afribapayStatusLookupFailureMetadata,
  AfribapayApiError,
  createAfribapayPayin,
  createAfribapayPayout,
  getAfribapayProviderErrorDetails,
  getAfribapayRoute,
  getAfribapayTransactionStatus,
  isAfribapayConfigured,
  requestAfribapayWalletOtp,
  type AfribapayTransaction,
} from "../lib/afribapay";
import { settleAfribapayResult } from "../lib/afribapaySettlement";
import { serializePublicTransactionMetadata } from "../lib/publicTransactionMetadata";
import {
  merchantKeyMatchesEndpoint,
  merchantUserIdMatches,
  payinSchema,
  payoutSchema,
  resolveMerchantFeeBreakdown,
  resolveMerchantNotificationUrl,
  resolveMerchantSiteReference,
  validateMerchantRequiredFields,
} from "../lib/merchantApiContract";
import { getAvailableOperatorMap } from "./services";
import { getTransactionMinimum } from "../lib/transactionMinimums";
import { isSafeWebhookTarget } from "../lib/secureWebhookTarget";
import { getConfiguredProviderForRoute } from "../lib/providerRouting";

const router = Router();

type PaymentProvider = "PIXPAY" | "MAVIANCE" | "PAWAPAY" | "ACCOUNTPE" | "PAYDUNYA" | "MESOMB" | "AFRIBAPAY";

async function rejectUnverifiedMerchant(res: Response, userId: number): Promise<boolean> {
  try {
    const missingLevel = await getMissingVerification(userId, "kyb");
    if (!missingLevel) return false;
    res.status(403).json(verificationRequiredError(missingLevel));
    return true;
  } catch (err) {
    logger.error({ err }, "Merchant verification status check failed");
    res.status(503).json({
      error: "VerificationStatusUnavailable",
      message: "Impossible de vérifier le statut de vérification du compte.",
    });
    return true;
  }
}

async function getConfiguredProvider(
  country: string,
  operator: string,
  type: "DEPOSIT" | "WITHDRAWAL",
  userId?: number | null,
): Promise<PaymentProvider> {
  return getConfiguredProviderForRoute(country, operator, type, userId);
}

async function getProviderService(
  provider: PaymentProvider,
  country: string,
  operator: string,
  currency: string,
  type: "DEPOSIT" | "WITHDRAWAL",
): Promise<string | number | null> {
  if (provider === "PIXPAY" && !isPixPayDocumentedRouteImplemented(country, operator, type)) {
    return null;
  }
  if (provider === "PIXPAY" && country.toUpperCase() === "GM" && operator.toUpperCase() === "QMONEY" && type === "DEPOSIT") {
    return null;
  }
  if (provider === "PIXPAY" && process.env["PIXPAY_ENV"] !== "production") {
    const documentedTestId = getPixPayDocumentedServiceId(country, operator, type);
    if (documentedTestId !== null) return documentedTestId;
  }
  if (provider === "ACCOUNTPE") {
    const method = await getAccountPeMethod(country, operator).catch(() => null);
    return method?.payment_method ?? null;
  }
  if (provider === "PAYDUNYA") return getPaydunyaChannel(country, operator, type);
  if (provider === "MESOMB") return getMeSombServiceForRoute(country, operator);
  if (provider === "AFRIBAPAY") {
    const route = await getAfribapayRoute(country, operator, currency, type).catch(() => null);
    if (!route) return null;
    return type === "DEPOSIT" && route.supportsPayin || type === "WITHDRAWAL" && route.supportsPayout
      ? route.providerCode
      : null;
  }
  if (provider === "PAWAPAY") {
    const result = await pgQuery<{ provider_code: string }>(
      "SELECT provider_code FROM pawapay_services WHERE country = $1 AND operator = $2 AND currency = $3 AND type = $4 AND active = TRUE LIMIT 1",
      [country.toUpperCase(), operator.toUpperCase(), currency.toUpperCase(), type],
    ).catch(() => ({ rows: [] as { provider_code: string }[] }));
    return result.rows[0]?.provider_code ?? null;
  }

  const table = provider === "MAVIANCE" ? "maviance_services" : "pixpay_services";
  const result = await pgQuery<{ service_id: number }>(
    `SELECT service_id FROM ${table}
     WHERE (country = $1 OR country IS NULL) AND operator = $2 AND currency = $3 AND type = $4 AND active = TRUE
     ORDER BY (country IS NOT NULL) DESC
     LIMIT 1`,
    [country.toUpperCase(), operator.toUpperCase(), currency.toUpperCase(), type],
  ).catch(() => ({ rows: [] as { service_id: number }[] }));
  const serviceId = Number(result.rows[0]?.service_id);
  return Number.isFinite(serviceId) && serviceId > 0 ? serviceId : null;
}

async function getMerchantFeeBreakdown(
  userId: number,
  country: string,
  operator: string,
  type: "DEPOSIT" | "WITHDRAWAL",
  selectedProvider?: PaymentProvider,
): Promise<{ total: number; providerFee: number; margin: number } | undefined> {
  const provider = selectedProvider ??
    await getConfiguredProvider(country, operator, type, userId);
  const globalFee = await getGlobalOperatorFeeBreakdown(country, operator, type, provider);
  let customMargin: number | null = null;
  try {
    const custom = await pgQuery<{
      margin_deposit: string;
      margin_withdrawal: string;
    }>(
      "SELECT margin_deposit, margin_withdrawal FROM user_operator_fees WHERE user_id = $1 AND country = $2 AND operator = $3 LIMIT 1",
      [userId, country.toUpperCase(), operator.toUpperCase()],
    );
    if (custom.rows.length) {
      const row = custom.rows[0];
      const margin = Number(type === "DEPOSIT" ? row.margin_deposit : row.margin_withdrawal);
      if (Number.isFinite(margin)) customMargin = margin;
    }
  } catch {
    // Fall through to legacy user fee and global defaults.
  }
  if (customMargin !== null && globalFee) {
    return {
      total: globalFee.providerFee + customMargin,
      providerFee: globalFee.providerFee,
      margin: customMargin,
    };
  }

  const [legacyFee] = await db
    .select()
    .from(userFeesTable)
    .where(and(
      eq(userFeesTable.userId, userId),
      eq(userFeesTable.country, country.toUpperCase()),
      eq(userFeesTable.operator, operator.toUpperCase()),
      eq(userFeesTable.transactionType, type as TransactionType),
    ))
    .limit(1);
  const legacyRate = legacyFee?.rate != null ? Number(legacyFee.rate) : null;
  return resolveMerchantFeeBreakdown(null, legacyRate, globalFee);
}

type AvailableMerchantRoute = {
  deposit: string[];
  withdrawal: string[];
  otp?: Record<string, { required: boolean; mode: string | null; ussdCode: string | null }>;
};

type MerchantCatalogFee = {
  feeRate: number;
  minFee: number;
  maxFee: number | null;
  otp?: { required: boolean; mode: string | null; ussdCode: string | null };
};

async function buildMerchantOperatorCatalog(
  userId: number,
  available: Record<string, AvailableMerchantRoute>,
) {
  const [customFeeResult, legacyFeeRows, globalFeeResult, providerFeeResult, defaultMargin] = await Promise.all([
    pgQuery<{
      country: string;
      operator: string;
      margin_deposit: string;
      margin_withdrawal: string;
    }>(
      `SELECT country, operator, margin_deposit, margin_withdrawal
       FROM user_operator_fees
       WHERE user_id = $1`,
      [userId],
    ),
    db.select().from(userFeesTable).where(eq(userFeesTable.userId, userId)),
    pgQuery<{
      country: string;
      operator: string;
      provider_fee_deposit: string | null;
      provider_fee_withdrawal: string | null;
      yook_margin_deposit: string | null;
      yook_margin_withdrawal: string | null;
    }>(
      `SELECT country, operator,
         COALESCE(provider_fee_deposit, provider_fee) AS provider_fee_deposit,
         COALESCE(provider_fee_withdrawal, provider_fee) AS provider_fee_withdrawal,
         COALESCE(yook_margin_deposit, yook_margin) AS yook_margin_deposit,
         COALESCE(yook_margin_withdrawal, yook_margin) AS yook_margin_withdrawal
       FROM global_operator_fees`,
    ),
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
    getDefaultMargin(),
  ]);

  const customFees = new Map<string, { deposit: number; withdrawal: number }>();
  for (const row of customFeeResult.rows) {
    const marginDeposit = Number(row.margin_deposit);
    const marginWithdrawal = Number(row.margin_withdrawal);
    customFees.set(`${row.country.toUpperCase()}:${row.operator.toUpperCase()}`, {
      deposit: marginDeposit,
      withdrawal: marginWithdrawal,
    });
  }

  const legacyFees = new Map(
    legacyFeeRows.map((row) => [
      `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.transactionType.toUpperCase()}`,
      Number(row.rate),
    ]),
  );
  const globalFees = new Map(
    globalFeeResult.rows.map((row) => [
      `${row.country.toUpperCase()}:${row.operator.toUpperCase()}`,
      {
        deposit: {
          providerFee: Number(row.provider_fee_deposit),
          margin: Number(row.yook_margin_deposit),
        },
        withdrawal: {
          providerFee: Number(row.provider_fee_withdrawal),
          margin: Number(row.yook_margin_withdrawal),
        },
      },
    ]),
  );
  const providerFeeMap = new Map(
    providerFeeResult.rows.map((row) => [
      `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.provider.toUpperCase()}:${row.transaction_type.toUpperCase()}`,
      Number(row.provider_fee),
    ]),
  );

  const catalog: Record<string, {
    currency: string;
    operators: Record<string, { payin?: MerchantCatalogFee; payout?: MerchantCatalogFee }>;
  }> = {};

  for (const [rawCountry, routes] of Object.entries(available)) {
    const country = rawCountry.toUpperCase() as Country;
    const currency = CURRENCY_MAP[country];
    if (!currency) continue;

    const operators = new Set([...routes.deposit, ...routes.withdrawal].map((operator) => operator.toUpperCase()));
    for (const operatorName of operators) {
      const operator = operatorName as Operator;
      const key = `${country}:${operator}`;
      const custom = customFees.get(key);
      const global = globalFees.get(key);
      const item: { payin?: MerchantCatalogFee; payout?: MerchantCatalogFee } = {};

      for (const transactionType of ["DEPOSIT", "WITHDRAWAL"] as const) {
        const isPayin = transactionType === "DEPOSIT";
        const enabled = isPayin
          ? routes.deposit.some((value) => value.toUpperCase() === operator)
          : routes.withdrawal.some((value) => value.toUpperCase() === operator);
        const config = FEE_TABLE[country]?.[operator]?.[transactionType];
        if (!enabled || !config) continue;
        const [selectedProvider, defaultProvider] = await Promise.all([
          getConfiguredProvider(country, operator, transactionType, userId),
          getConfiguredProvider(country, operator, transactionType),
        ]);
        let taxRatePercent = 0;
        if (selectedProvider === "AFRIBAPAY") {
          const route = await getAfribapayRoute(
            country,
            operator,
            currency,
            transactionType,
          );
          if (!route || route.taxRatePercent === null) {
            throw new Error(`Tax rate unavailable for ${country}/${operator}/${transactionType}.`);
          }
          taxRatePercent = route.taxRatePercent;
        }

        const legacyRate = legacyFees.get(`${key}:${transactionType}`) ?? null;
        const globalPart = global?.[isPayin ? "deposit" : "withdrawal"];
        const providerFee = resolveProviderFeeRate({
          provider: selectedProvider,
          defaultProvider,
          savedProviderFee: providerFeeMap.get(
            `${country}:${operator}:${selectedProvider}:${transactionType}`,
          ),
          legacyProviderFee: globalPart?.providerFee,
          fallbackProviderFee: config.rate,
        });
        const customMargin = custom?.[isPayin ? "deposit" : "withdrawal"];
        const margin = customMargin ?? globalPart?.margin ?? defaultMargin;
        const globalFee = {
          providerFee,
          margin,
          total: providerFee + margin,
        };
        const customFee = customMargin === undefined
          ? null
          : { total: providerFee + customMargin, providerFee, margin: customMargin };
        const resolved = resolveMerchantFeeBreakdown(customFee, legacyRate, globalFee);
        const fee = {
          feeRate: (resolved?.total ?? config.rate) * (1 + taxRatePercent / 100),
          minFee: config.minFee + Math.round(config.minFee * taxRatePercent / 100),
          maxFee: config.maxFee === null
            ? null
            : config.maxFee + Math.round(config.maxFee * taxRatePercent / 100),
        };
        if (isPayin) {
          const otp = routes.otp?.[`${operator}:DEPOSIT`];
          item.payin = {
            ...fee,
            ...(otp ? { otp: { required: otp.required, mode: otp.mode, ussdCode: otp.ussdCode } } : {}),
          };
        }
        else item.payout = fee;
      }

      if (item.payin || item.payout) {
        catalog[rawCountry] ??= { currency, operators: {} };
        catalog[rawCountry].operators[operator] = item;
      }
    }
  }

  return Object.fromEntries(
    Object.entries(catalog)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([country, value]) => [
        country,
        {
          currency: value.currency,
          operators: Object.fromEntries(
            Object.entries(value.operators).sort(([left], [right]) => left.localeCompare(right)),
          ),
        },
      ]),
  );
}

async function resolveMerchantFromKey(rawKey: string): Promise<{ userId: number; accountNumber: string; webhookUrl: string | null; keyId: number } | null> {
  const hash = createHash("sha256").update(rawKey).digest("hex");
  const [key] = await db
    .select({
      id: apiKeysTable.id,
      userId: apiKeysTable.userId,
      accountNumber: usersTable.accountNumber,
      webhookUrl: usersTable.webhookUrl,
      keyType: apiKeysTable.keyType,
      active: apiKeysTable.active,
    })
    .from(apiKeysTable)
    .innerJoin(usersTable, eq(apiKeysTable.userId, usersTable.id))
    .where(and(eq(apiKeysTable.keyHash, hash), eq(apiKeysTable.active, true)))
    .limit(1);
  if (!key || !merchantKeyMatchesEndpoint(key.keyType, "payin")) return null;
  await db.update(apiKeysTable).set({ lastUsedAt: new Date() }).where(eq(apiKeysTable.id, key.id));
  return { userId: key.userId, accountNumber: key.accountNumber, webhookUrl: key.webhookUrl ?? null, keyId: key.id };
}

async function resolveMerchantFromAnyKey(rawKey: string): Promise<{ userId: number; keyId: number; keyType: string } | null> {
  const hash = createHash("sha256").update(rawKey).digest("hex");
  const [key] = await db
    .select({ id: apiKeysTable.id, userId: apiKeysTable.userId, keyType: apiKeysTable.keyType, active: apiKeysTable.active })
    .from(apiKeysTable)
    .where(and(eq(apiKeysTable.keyHash, hash), eq(apiKeysTable.active, true)))
    .limit(1);
  if (!key) return null;
  await db.update(apiKeysTable).set({ lastUsedAt: new Date() }).where(eq(apiKeysTable.id, key.id));
  return { userId: key.userId, keyId: key.id, keyType: key.keyType };
}

async function handleMerchantOtpRequest(req: import("express").Request, res: Response) {
  const rawKey = (req.headers["x-api-key"] as string | undefined)?.trim();
  if (!rawKey) {
    res.status(401).json({ error: "Unauthorized", message: "En-tête x-api-key manquant." });
    return;
  }

  const merchant = await resolveMerchantFromKey(rawKey).catch(() => null);
  if (!merchant) {
    res.status(401).json({ error: "Unauthorized", message: "Clé API invalide, révoquée ou de type incorrect." });
    return;
  }
  if (await rejectUnverifiedMerchant(res, merchant.userId)) return;

  const parsed = z.object({
    country: z.string().length(2).toUpperCase(),
    operator: z.string().min(2).max(20).toUpperCase(),
    phone: z.string().min(6).max(20),
    amount: z.number().int().positive(),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ValidationError", message: "Pays, opérateur, téléphone ou montant invalide." });
    return;
  }

  const { country, operator, phone, amount } = parsed.data;
  const currency = CURRENCY_MAP[country as Country];
  if (!currency) {
    res.status(400).json({ error: "ValidationError", message: "Pays non pris en charge." });
    return;
  }

  try {
    const selectedProvider = await getConfiguredProvider(country, operator, "DEPOSIT", merchant.userId);
    if (selectedProvider !== "AFRIBAPAY") {
      res.status(400).json({
        error: "OtpApiUnavailable",
        message: "Cette route ne prend pas en charge l’envoi d’un code par API. Consultez le catalogue pour les instructions de validation.",
      });
      return;
    }

    const route = await getAfribapayRoute(country, operator, currency, "DEPOSIT");
    if (!route?.otpRequired || route.otpMode !== "API") {
      res.status(400).json({
        error: "OtpNotRequired",
        message: "Cette route ne demande pas l’envoi d’un code par API.",
      });
      return;
    }

    await requestAfribapayWalletOtp({ country, operator, phoneNumber: phone, amount, currency });
    res.status(202).json({
      success: true,
      sent: true,
      message: "Le code de validation a été envoyé au numéro fourni.",
    });
  } catch (error) {
    logger.warn(
      {
        merchantUserId: merchant.userId,
        country,
        operator,
        providerErrorDetails: getAfribapayProviderErrorDetails(error),
      },
      "Merchant OTP request failed",
    );
    res.status(502).json({
      error: "OtpRequestFailed",
      message: "Impossible d’envoyer le code de validation. Vérifiez les informations et réessayez.",
    });
  }
}

// GET /api/merchant/v1/catalog — active country/operator routes and merchant fees.
router.get("/v1/catalog", merchantApiRateLimit, async (req, res) => {
  const rawKey = (req.headers["x-api-key"] as string | undefined)?.trim();
  if (!rawKey) {
    res.status(401).json({ error: "Unauthorized", message: "En-tête x-api-key manquant." });
    return;
  }

  const merchant = await resolveMerchantFromAnyKey(rawKey).catch(() => null);
  if (!merchant) {
    res.status(401).json({ error: "Unauthorized", message: "Clé API invalide ou révoquée." });
    return;
  }
  if (await rejectUnverifiedMerchant(res, merchant.userId)) return;

  try {
    const available = await getAvailableOperatorMap(merchant.userId);
    const countries = await buildMerchantOperatorCatalog(merchant.userId, available);
    res.json({ success: true, countries });
  } catch (err) {
    logger.error({ err, merchantUserId: merchant.userId }, "Merchant catalog error");
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue marchand est temporairement indisponible.",
    });
  }
});

router.post("/v1/otp", merchantApiRateLimit, handleMerchantOtpRequest);
// Legacy alias retained for existing clients; public docs use the provider-neutral route above.
router.post("/v1/afribapay/otp", merchantApiRateLimit, handleMerchantOtpRequest);

// POST /api/merchant/v1/payin
router.post("/v1/payin", merchantApiRateLimit, async (req, res) => {
  const rawKey = (req.headers["x-api-key"] as string | undefined)?.trim();
  if (!rawKey) {
    res.status(401).json({ error: "Unauthorized", message: "En-tête x-api-key manquant." });
    return;
  }

  const merchant = await resolveMerchantFromKey(rawKey).catch(() => null);
  if (!merchant) {
    res.status(401).json({ error: "Unauthorized", message: "Clé API invalide, révoquée ou de type incorrect." });
    return;
  }
  if (await rejectUnverifiedMerchant(res, merchant.userId)) return;

  const parse = payinSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message });
    return;
  }
  if (!merchantUserIdMatches(parse.data.user_id, merchant.accountNumber)) {
    res.status(403).json({
      error: "MerchantIdentityMismatch",
      message: "user_id ne correspond pas au propriétaire de cette clé API.",
    });
    return;
  }

  const { country, operator, phone, amount, omOtp, metadata, name, email } = parse.data;
  const requestNotificationUrl = resolveMerchantNotificationUrl(parse.data, null);
  const notificationUrl = resolveMerchantNotificationUrl(parse.data, merchant.webhookUrl);
  const merchantSiteReference = resolveMerchantSiteReference(parse.data, metadata);
  const requiredFieldsError = validateMerchantRequiredFields({
    merchantSiteReference,
    notificationUrl,
  });
  if (requiredFieldsError) {
    res.status(400).json({ error: "ValidationError", message: requiredFieldsError });
    return;
  }
  const currency = CURRENCY_MAP[country as Country];
  if (!currency) {
    res.status(400).json({ error: "ValidationError", message: `Pays non supporté : ${country}` });
    return;
  }
  const minimumAmount = await getTransactionMinimum(currency, "DEPOSIT");
  if (amount < minimumAmount) {
    res.status(400).json({
      error: "AmountTooLow",
      message: `Le montant minimum de dépôt est de ${minimumAmount.toLocaleString("fr-FR")} ${currency}.`,
    });
    return;
  }

  const documentedFlow = getOperatorFlow(operator, country);

  try {
    if (requestNotificationUrl && !(await isSafeWebhookTarget(requestNotificationUrl))) {
      res.status(400).json({
        error: "ValidationError",
        message: "notificationUrl doit être une URL HTTPS publique sans identifiants.",
      });
      return;
    }
    if (!await isGlobalOperatorEnabled(country, operator)) {
      res.status(503).json({ error: "OperatorDisabled", message: "Cet opérateur est temporairement indisponible." });
      return;
    }
    let afribaCatalogRoute: Awaited<ReturnType<typeof getAfribapayRoute>>;
    try {
      afribaCatalogRoute = await getAfribapayRoute(country, operator, currency, "DEPOSIT");
    } catch (error) {
      req.log.error({ err: error, country, operator }, "Afribapay catalogue validation failed for merchant pay-in");
      res.status(503).json({
        error: "CatalogUnavailable",
        message: "Le catalogue Afribapay est temporairement indisponible.",
      });
      return;
    }
    if (!afribaCatalogRoute?.supportsPayin) {
      res.status(400).json({
        error: "UnsupportedAfribapayRoute",
        message: "Ce pays ou cet opérateur ne figure pas dans le catalogue Afribapay des dépôts.",
      });
      return;
    }
    const provider = await getConfiguredProvider(country, operator, "DEPOSIT", merchant.userId);
    const feeConfig = await getMerchantFeeBreakdown(merchant.userId, country, operator, "DEPOSIT", provider);
    const flow = provider === "PIXPAY" ? documentedFlow : "STANDARD";
    const isAccountPeHostedNigeria = provider === "ACCOUNTPE" && country === "NG";
    if (provider === "PAYDUNYA" && !isPaydunyaSoftPayConfigured()) {
      res.status(503).json({
        error: "ProviderNotConfigured",
        message: "PayDunya SoftPay exige les clés de production et PAYDUNYA_MODE=live.",
      });
      return;
    }
    if (provider === "MESOMB" && !isMeSombConfigured()) {
      res.status(503).json({
        error: "ProviderNotConfigured",
        message: "MeSomb n’est pas configuré pour les dépôts marchands.",
      });
      return;
    }
    if (provider === "AFRIBAPAY" && !isAfribapayConfigured("DEPOSIT")) {
      res.status(503).json({ error: "ServiceNotAvailable", message: "Les dépôts ne sont pas disponibles pour le moment." });
      return;
    }
    const afribaRoute = provider === "AFRIBAPAY" ? afribaCatalogRoute : null;
    if (provider === "AFRIBAPAY" &&
        (!afribaRoute || !afribaRoute.supportsPayin || afribaRoute.taxRatePercent === null)) {
      res.status(503).json({ error: "ServiceNotAvailable", message: "L’opérateur est temporairement indisponible." });
      return;
    }
    if (!isAccountPeHostedNigeria && phone.length < 6) {
      res.status(400).json({ error: "PhoneRequired", message: "Le champ phone doit contenir un numéro valide." });
      return;
    }
    const requiresOtp = provider === "PAYDUNYA"
      ? paydunyaSoftPayRequiresOtp(country, operator)
      : provider === "AFRIBAPAY"
      ? Boolean(afribaRoute?.otpRequired)
      : flow === "OTP" && provider !== "ACCOUNTPE";
    if (requiresOtp && !omOtp &&
        (provider !== "ACCOUNTPE" || ["CI", "SN", "BF"].includes(country.toUpperCase()))) {
      res.status(400).json({
        error: "OtpRequired",
        message: "Un code de validation est requis. Consultez le catalogue marchand pour les instructions correspondant à ce pays et cet opérateur.",
        ...(afribaRoute?.otpRequired
          ? {
              otp: {
                required: true,
                mode: afribaRoute.otpMode,
                ussdCode: afribaRoute.ussdCode,
              },
            }
          : {}),
      });
      return;
    }
    const serviceId = await getProviderService(provider, country, operator, currency, "DEPOSIT");
    if (serviceId === null) {
      res.status(503).json({ error: "ServiceNotAvailable", message: "L’opérateur est temporairement indisponible." });
      return;
    }
    const baseFee = calculateFeeWithRate(
      amount,
      country as Country,
      operator as Operator,
      "DEPOSIT",
      feeConfig?.total,
    );
    const fee = provider === "AFRIBAPAY"
      ? includeTaxInMerchantFee(baseFee, "DEPOSIT", afribaRoute!.taxRatePercent!)
      : baseFee;
    if (provider === "ACCOUNTPE" && !name) {
      res.status(400).json({ error: "CustomerNameRequired", message: "Le champ name est requis avec AccountPe." });
      return;
    }
    if (provider === "PAYDUNYA" && (!name || !email)) {
      res.status(400).json({
        error: "CustomerDetailsRequired",
        message: "Les champs name et email du payeur sont requis par PayDunya SoftPay.",
      });
      return;
    }
    const reference = generateReference();

    const transactionMetadata = {
      ...(metadata ?? {}),
      ...(notificationUrl ? { notificationUrl } : {}),
      ...(merchantSiteReference ? { merchantReference: merchantSiteReference } : {}),
      source: "API",
      apiKeyId: merchant.keyId,
      provider,
      flow,
      providerAmount: amount,
      ...(name ? { customerName: name } : {}),
      ...(email ? { customerEmail: email } : {}),
      customerPhone: phone,
      ...(afribaRoute ? {
        afribapayOrderId: reference,
        afribapayOperatorCode: afribaRoute.providerCode,
        afribapayInitiatedAt: new Date().toISOString(),
      } : {}),
    };
    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
      userId: merchant.userId,
      type: "DEPOSIT",
      amount: String(amount),
      fee: String(fee.feeAmount),
      netAmount: String(fee.netAmount),
      feeRate: String(fee.feeRate),
      currency,
      country,
      operator,
      phone: phone || null,
      reference,
      status: "PENDING",
      yookpayMargin: String(Math.round(amount * (feeConfig?.margin ?? 0))),
      metadata: transactionMetadata,
    });

    logger.info({ merchantUserId: merchant.userId, ref: reference, amount, flow, provider }, "Merchant payin initiated");

    const resp: Record<string, unknown> = {
      success: true,
      reference,
      status: "PENDING",
      flow,
      amount,
      netAmount: fee.netAmount,
      feeAmount: fee.feeAmount,
      feeRate: fee.feeRate,
      currency,
      transactionId: tx!.id,
    };

    if (provider === "AFRIBAPAY" && afribaRoute) {
      let result: AfribapayTransaction | null = null;
      let afribapayMetadata = (tx!.metadata as Record<string, unknown> | null) ?? {};
      try {
        result = await createAfribapayPayin({
          country,
          operator,
          currency,
          phoneNumber: phone,
          amount,
          orderId: reference,
          referenceId: reference,
          otpCode: omOtp || undefined,
        });
      } catch (error) {
        afribapayMetadata = afribapaySubmissionFailureMetadata(afribapayMetadata, error);
        await db.update(transactionsTable).set({
          metadata: afribapayMetadata,
          updatedAt: new Date(),
        }).where(and(
          eq(transactionsTable.id, tx!.id),
          eq(transactionsTable.status, "PENDING"),
        ));
        logger.warn(
          {
            transactionId: tx!.id,
            statusCode: error instanceof AfribapayApiError ? error.statusCode : null,
            requestId: error instanceof AfribapayApiError ? error.requestId : undefined,
          },
          "Afribapay merchant pay-in outcome is being reconciled",
        );
        try {
          result = await getAfribapayTransactionStatus({ orderId: reference });
        } catch (statusError) {
          afribapayMetadata = afribapayStatusLookupFailureMetadata(afribapayMetadata, statusError);
          await db.update(transactionsTable).set({
            metadata: afribapayMetadata,
            updatedAt: new Date(),
          }).where(and(
            eq(transactionsTable.id, tx!.id),
            eq(transactionsTable.status, "PENDING"),
          ));
          // Do not treat a timeout or HTTP error as a final payment failure.
        }
      }
      if (result) {
        try {
          await settleAfribapayResult({ ...tx!, metadata: afribapayMetadata }, result);
        } catch (error) {
          logger.error({ transactionId: tx!.id, error }, "Afribapay merchant pay-in did not match its transaction");
          result = null;
        }
      }
      const [currentTx] = await db.select().from(transactionsTable)
        .where(eq(transactionsTable.id, tx!.id))
        .limit(1);
      const status = currentTx?.status ?? "PENDING";
      res.status(status === "PENDING" ? 202 : 201).json({
        ...resp,
        status,
        pending: status === "PENDING",
        ...(result?.transaction_id ? { providerReference: result.transaction_id } : {}),
        ...(result?.provider_link ?? result?.payment_link
          ? { paymentLink: result.provider_link ?? result.payment_link }
          : {}),
        message: status === "PENDING"
          ? "Demande envoyée. Le statut sera confirmé après traitement."
          : "Paiement confirmé.",
      });
      return;
    }

    if (provider === "ACCOUNTPE") {
      try {
        const method = await getAccountPeMethod(country, operator);
        if (!method || !name) {
          throw new AccountPeError("AccountPe ne prend pas en charge cet opérateur ou le nom du payeur est manquant.", 400, "INVALID_ACCOUNTPE_METHOD");
        }
        const result = await createAccountPePaymentRequest({
          country_code: country,
          name,
          email,
          ...(isAccountPeHostedNigeria ? {} : { mobile: normalizeAccountPeMobile(phone, country, method) }),
          transaction_id: reference,
          amount,
          ...(isAccountPeHostedNigeria ? {} : { payment_method: method.payment_method }),
          description: `Paiement YookPay ${reference}`,
          om_otp: omOtp,
        });
        const providerReference = result.data?.id ?? result.data?.swychr_reference;
        await db.update(transactionsTable).set({
          providerReference: providerReference == null ? null : String(providerReference),
          metadata: {
            ...transactionMetadata,
            accountPeTransactionId: result.data?.transaction_id ?? reference,
            accountPeStatus: result.data?.status ?? 0,
            accountPeCheckoutUrl: result.payment_link ?? null,
          },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx!.id));
        res.status(201).json({
          ...resp,
          providerReference: providerReference == null ? undefined : String(providerReference),
          pending: true,
          paymentLink: result.payment_link,
          message: result.message ?? "Confirmez le paiement sur votre téléphone.",
        });
        return;
      } catch (error) {
        const message = error instanceof AccountPeError
          ? error.message
          : "La demande de paiement AccountPe n’a pas pu être créée.";
        await db.update(transactionsTable).set({
          status: "FAILED",
          metadata: { ...transactionMetadata, accountPeError: message },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx!.id));
        logger.error({ error, reference, transactionId: tx!.id }, "AccountPe merchant payin failed");
        res.status(error instanceof AccountPeError && error.status === 503 ? 503 : 502).json({
          error: "ProviderError",
          message,
        });
        return;
      }
    }

    if (provider === "MESOMB") {
      try {
        const result = await createMeSombCollect({
          amount,
          currency,
          country,
          service: serviceId as MeSombService,
          phone,
          reference,
          customer: { name, email },
        });
        const providerTransaction = result.transaction;
        const metadataWithStatus = {
          ...transactionMetadata,
          mesombStatus: String(providerTransaction?.status ?? result.status ?? "PENDING").toUpperCase(),
          mesombInitiatedAt: new Date().toISOString(),
        };
        await db.update(transactionsTable).set({
          providerReference: providerTransaction?.pk ?? null,
          metadata: metadataWithStatus,
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx!.id));
        if (!providerTransaction && result.success === false) {
          await db.update(transactionsTable).set({ status: "FAILED", updatedAt: new Date() })
            .where(eq(transactionsTable.id, tx!.id));
          res.status(422).json({
            ...resp,
            success: false,
            status: "FAILED",
            pending: false,
            message: "MeSomb a refusé la demande de dépôt.",
          });
          return;
        }
        let settlement: Awaited<ReturnType<typeof settleMeSombTransaction>> | null = null;
        if (providerTransaction) {
          try {
            settlement = await settleMeSombTransaction(tx!, {
              ...providerTransaction,
              status: providerTransaction.status ?? result.status,
            });
          } catch (error) {
            const failureCode = getMeSombSettlementFailureCode(error);
            const amountDiagnostic = getMeSombSettlementAmountDiagnostic(error);
            const amountDetails = amountDiagnostic ? ` ${amountDiagnostic}` : "";
            logger.warn(
              {
                reference,
                transactionId: tx!.id,
                failureCode,
                ...(amountDiagnostic ? { amountDiagnostic } : {}),
              },
              `MeSomb merchant deposit response could not be verified ref=${getSafeMeSombLogReference(reference)} code=${failureCode}${amountDetails}; keeping transaction pending`,
            );
          }
        }
        const [currentTx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, tx!.id))
          .limit(1);
        const finalStatus = settlement?.state === "SETTLED" ? settlement.status : "PENDING";
        res.status(settlement?.state === "SETTLED" ? settlement.status === "SUCCESS" ? 200 : 422 : 202).json({
          ...resp,
          success: finalStatus !== "FAILED",
          providerReference: providerTransaction?.pk,
          status: finalStatus,
          pending: settlement?.state !== "SETTLED",
          message: finalStatus === "SUCCESS"
            ? "Dépôt confirmé par MeSomb."
            : finalStatus === "FAILED"
              ? "MeSomb n’a pas confirmé le dépôt."
              : "Validez le paiement sur votre téléphone. MeSomb confirmera le résultat.",
          ...(currentTx ? { transaction: { id: currentTx.id, status: currentTx.status } } : {}),
        });
      } catch (error) {
        const definitive = isMeSombDefinitiveFailure(error);
        const providerError = error instanceof MeSombApiError ? error : undefined;
        const errorCode = providerError?.code ?? "REQUEST_FAILED";
        const providerDiagnostics = {
          ...(providerError?.status ? { mesombHttpStatus: providerError.status } : {}),
          ...(providerError?.diagnosticCode ? { mesombDiagnosticCode: providerError.diagnosticCode } : {}),
          ...(providerError?.requestId ? { mesombRequestId: providerError.requestId } : {}),
        };
        await db.update(transactionsTable).set({
          status: definitive ? "FAILED" : "PENDING",
          metadata: {
            ...transactionMetadata,
            ...(definitive ? { mesombErrorCode: errorCode } : { mesombTransportErrorCode: errorCode }),
            ...providerDiagnostics,
          },
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx!.id), eq(transactionsTable.status, "PENDING")));
        logger.warn(
          { reference, transactionId: tx!.id, errorCode, ...providerDiagnostics },
          "MeSomb merchant payin did not return a verified result",
        );
        res.status(definitive ? 422 : 202).json({
          ...resp,
          success: !definitive,
          status: definitive ? "FAILED" : "PENDING",
          pending: !definitive,
          message: definitive
            ? "MeSomb a refusé la demande de dépôt."
            : "La demande a été envoyée, mais sa réponse doit encore être vérifiée.",
        });
      }
      return;
    }

    if (provider === "PAYDUNYA") {
      try {
        const result = await startPaydunyaDeposit(tx!, {
          otp: omOtp,
          customer: { name, email },
        });
        res.status(result.state === "SETTLED" ? result.status === "SUCCESS" ? 200 : 422 : 202).json({
          ...resp,
          success: result.status !== "FAILED",
          providerReference: result.providerToken,
          status: result.status ?? "PENDING",
          pending: result.state === "PENDING",
          flow: "SOFTPAY",
          message: result.message,
          actionLinks: result.actionLinks,
          ...(result.qrCodeDataUrl ? { qrCodeDataUrl: result.qrCodeDataUrl } : {}),
        });
      } catch (error) {
        const code = error instanceof PaydunyaApiError
          ? error.responseCode ?? error.name
          : "REQUEST_FAILED";
        logger.error({ reference, transactionId: tx!.id, code }, "PayDunya merchant payin failed");
        res.status(error instanceof PaydunyaApiError ? error.status ?? 502 : 502).json({
          error: "ProviderError",
          message: error instanceof Error ? error.message : "La demande de paiement PayDunya a échoué.",
        });
      }
      return;
    }

    if (provider === "MAVIANCE") {
      let result: Awaited<ReturnType<typeof mavInitDeposit>>;
      try {
        result = await mavInitDeposit({
          serviceId: serviceId as number,
          amount,
          currency,
          phone: normalizeMaviancePhone(phone, country),
          serviceNumber: getMavianceServiceNumber(country, operator, phone),
          trid: reference,
        });
      } catch (error) {
        await db.update(transactionsTable).set({
          status: "FAILED",
          metadata: { ...transactionMetadata, providerError: error instanceof Error ? error.message : String(error) },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx!.id));
        throw error;
      }
      const failed = isMavianceFailed(result.collect.status);
      await db.update(transactionsTable).set({
        providerReference: result.payToken,
        status: failed ? "FAILED" : "PENDING",
        metadata: {
          ...transactionMetadata,
          mavInitiatedAt: new Date().toISOString(),
          mavPayToken: result.payToken,
          mavQuoteId: result.quote.quoteId,
          mavCollectStatus: result.collect.status,
          mavErrorCode: result.collect.errorCode,
          mavMessage: result.collect.message,
          mavQuoteFees: result.quote.fees,
        },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx!.id));
      if (failed) {
        res.status(422).json({ error: "ProviderFailed", message: result.collect.message ?? "Dépôt refusé par l’opérateur." });
        return;
      }
      res.status(201).json({ ...resp, providerReference: result.payToken });
      return;
    }

    if (provider === "PAWAPAY") {
      const depositId = randomUUID();
      await db.update(transactionsTable).set({
        providerReference: depositId,
        metadata: { ...transactionMetadata, pawaInitiatedAt: new Date().toISOString() },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx!.id));
      try {
        const result = await pawaDeposit({
          amount,
          currency,
          phone: normalizePawaPayPhone(phone, country),
          provider: String(serviceId),
          depositId,
        });
        const state = pawaResultStatus(result);
        const finalStatus = state.status.toUpperCase() === "REJECTED" ? "FAILED" : pawaFinalStatus(state.status);
        await db.update(transactionsTable).set({
          providerReference: state.depositId ?? depositId,
          metadata: { ...transactionMetadata, pawaStatus: state.status, pawaFailureCode: state.failureReason?.failureCode },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx!.id));
        if (finalStatus) await settleProviderTransaction(tx!.id, finalStatus);
        if (finalStatus === "FAILED") {
          res.status(422).json({ error: "ProviderFailed", message: state.failureReason?.failureMessage ?? "Dépôt refusé." });
          return;
        }
        res.status(201).json({ ...resp, providerReference: state.depositId ?? depositId, pending: true });
        return;
      } catch (error) {
        await db.update(transactionsTable).set({
          metadata: { ...transactionMetadata, pawaTransportError: error instanceof Error ? error.message : String(error) },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx!.id));
        res.status(202).json({ ...resp, pending: true, message: "Demande en cours de réconciliation." });
        return;
      }
    }

    const pixResult = await callPixPayAirtime({
      currency,
      serviceId: serviceId as number,
      amount,
      phone,
      customData: reference,
      omOtp,
    });
    await db.update(transactionsTable).set({
      providerReference: String(pixResult.pixTransactionId ?? ""),
      metadata: { ...transactionMetadata, ...(pixResult.smsLink ? { smsLink: pixResult.smsLink } : {}) },
      updatedAt: new Date(),
    }).where(eq(transactionsTable.id, tx!.id));
    resp["providerReference"] = pixResult.pixTransactionId;
    if (pixResult.smsLink) resp["smsLink"] = pixResult.smsLink;
    res.status(201).json(resp);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    logger.error({ err, merchantUserId: merchant.userId }, "Merchant payin error");
    res.status(500).json({ error: "PayinFailed", message });
  }
});

// POST /api/merchant/v1/payout
router.post("/v1/payout", merchantApiRateLimit, async (req, res) => {
  const rawKey = (req.headers["x-api-key"] as string | undefined)?.trim();
  if (!rawKey) {
    res.status(401).json({ error: "Unauthorized", message: "En-tête x-api-key manquant." });
    return;
  }

  // Validate payout key
  const hash = createHash("sha256").update(rawKey).digest("hex");
  const [keyRow] = await db
    .select({
      id: apiKeysTable.id,
      userId: apiKeysTable.userId,
      accountNumber: usersTable.accountNumber,
      webhookUrl: usersTable.webhookUrl,
      keyType: apiKeysTable.keyType,
      active: apiKeysTable.active,
    })
    .from(apiKeysTable)
    .innerJoin(usersTable, eq(apiKeysTable.userId, usersTable.id))
    .where(and(eq(apiKeysTable.keyHash, hash), eq(apiKeysTable.active, true)))
    .limit(1);

  if (!keyRow || !merchantKeyMatchesEndpoint(keyRow.keyType, "payout")) {
    res.status(401).json({ error: "Unauthorized", message: "Clé API invalide, révoquée ou de type incorrect (payout requis)." });
    return;
  }

  if (await rejectUnverifiedMerchant(res, keyRow.userId)) return;
  await db.update(apiKeysTable).set({ lastUsedAt: new Date() }).where(eq(apiKeysTable.id, keyRow.id));
  const merchantUserId = keyRow.userId;

  const parse = payoutSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message });
    return;
  }
  if (!merchantUserIdMatches(parse.data.user_id, keyRow.accountNumber)) {
    res.status(403).json({
      error: "MerchantIdentityMismatch",
      message: "user_id ne correspond pas au propriétaire de cette clé API.",
    });
    return;
  }

  const { country, operator, phone, amount, beneficiaryName, bankCode, accountNumber, feeBearer, metadata } = parse.data;
  const requestNotificationUrl = resolveMerchantNotificationUrl(parse.data, null);
  const notificationUrl = resolveMerchantNotificationUrl(parse.data, keyRow.webhookUrl ?? null);
  const merchantSiteReference = resolveMerchantSiteReference(parse.data, metadata);
  const requiredFieldsError = validateMerchantRequiredFields({
    merchantSiteReference,
    notificationUrl,
  });
  if (requiredFieldsError) {
    res.status(400).json({ error: "ValidationError", message: requiredFieldsError });
    return;
  }
  const currency = CURRENCY_MAP[country as Country];
  if (!currency) {
    res.status(400).json({ error: "ValidationError", message: `Pays non supporté : ${country}` });
    return;
  }
  const minimumAmount = await getTransactionMinimum(currency, "WITHDRAWAL");
  if (amount < minimumAmount) {
    res.status(400).json({
      error: "AmountTooLow",
      message: `Le montant minimum de retrait est de ${minimumAmount.toLocaleString("fr-FR")} ${currency}.`,
    });
    return;
  }

  try {
    if (requestNotificationUrl && !(await isSafeWebhookTarget(requestNotificationUrl))) {
      res.status(400).json({
        error: "ValidationError",
        message: "notificationUrl doit être une URL HTTPS publique sans identifiants.",
      });
      return;
    }
    if (!await isGlobalOperatorEnabled(country, operator)) {
      res.status(503).json({ error: "OperatorDisabled", message: "Cet opérateur est temporairement indisponible." });
      return;
    }
    let afribaCatalogRoute: Awaited<ReturnType<typeof getAfribapayRoute>>;
    try {
      afribaCatalogRoute = await getAfribapayRoute(country, operator, currency, "WITHDRAWAL");
    } catch (error) {
      req.log.error({ err: error, country, operator }, "Afribapay catalogue validation failed for merchant payout");
      res.status(503).json({
        error: "CatalogUnavailable",
        message: "Le catalogue Afribapay est temporairement indisponible.",
      });
      return;
    }
    if (!afribaCatalogRoute?.supportsPayout) {
      res.status(400).json({
        error: "UnsupportedAfribapayRoute",
        message: "Ce pays ou cet opérateur ne figure pas dans le catalogue Afribapay des retraits.",
      });
      return;
    }
    const wallet = await getOrCreateWallet(merchantUserId, currency, country);

    if (!wallet) {
      res.status(400).json({ error: "WalletNotFound", message: `Wallet ${currency} introuvable.` });
      return;
    }

    const balance = parseFloat(wallet.balance);
    const provider = await getConfiguredProvider(country, operator, "WITHDRAWAL", merchantUserId);
    const feeConfig = await getMerchantFeeBreakdown(merchantUserId, country, operator, "WITHDRAWAL", provider);
    if (provider === "PAYDUNYA" && !isPaydunyaConfigured("WITHDRAWAL")) {
      res.status(503).json({
        error: "ProviderNotConfigured",
        message: "PayDunya doit être configuré en mode production avant d’activer les retraits.",
      });
      return;
    }
    if (provider === "ACCOUNTPE" && !isAccountPePayoutConfigured()) {
      res.status(503).json({
        error: "ProviderNotConfigured",
        message: "AccountPe n’est pas encore configuré avec sa clé API, ses webhooks et une URL publique.",
      });
      return;
    }
    if (provider === "MESOMB" && !isMeSombConfigured()) {
      res.status(503).json({
        error: "ProviderNotConfigured",
        message: "MeSomb n’est pas configuré pour les retraits marchands.",
      });
      return;
    }
    if (provider === "AFRIBAPAY" && !isAfribapayConfigured("WITHDRAWAL")) {
      res.status(503).json({
        error: "ServiceNotAvailable",
        message: "Les retraits ne sont pas disponibles pour le moment.",
      });
      return;
    }
    const afribaRoute = provider === "AFRIBAPAY" ? afribaCatalogRoute : null;
    if (provider === "AFRIBAPAY" &&
        (!afribaRoute || !afribaRoute.supportsPayout || afribaRoute.taxRatePercent === null)) {
      res.status(503).json({
        error: "ServiceNotAvailable",
        message: "L’opérateur est temporairement indisponible.",
      });
      return;
    }
    const accountPeMethod = provider === "ACCOUNTPE"
      ? await getAccountPeMethod(country, operator).catch(() => null)
      : null;
    const isAccountPeNigeriaBank = provider === "ACCOUNTPE" && country === "NG" && operator === "BANK_TRANSFER";
    const serviceId = await getProviderService(provider, country, operator, currency, "WITHDRAWAL");
    if (provider === "ACCOUNTPE" && !beneficiaryName) {
      res.status(400).json({ error: "BeneficiaryRequired", message: "Le nom complet du bénéficiaire est requis pour ce retrait." });
      return;
    }
    if (isAccountPeNigeriaBank && (!bankCode || !accountNumber)) {
      res.status(400).json({ error: "BankDetailsRequired", message: "bankCode et accountNumber sont requis pour un virement au Nigeria." });
      return;
    }
    if (serviceId === null) {
      res.status(503).json({ error: "ServiceNotAvailable", message: "L’opérateur est temporairement indisponible." });
      return;
    }
    const baseFee = calculateFeeWithRate(
      amount,
      country as Country,
      operator as Operator,
      "WITHDRAWAL",
      feeConfig?.total,
    );
    const fee = provider === "AFRIBAPAY"
      ? includeTaxInMerchantFee(baseFee, "WITHDRAWAL", afribaRoute!.taxRatePercent!)
      : baseFee;
    let paydunyaAccountAlias: string | null = null;
    if (provider === "PAYDUNYA") {
      try {
        paydunyaAccountAlias = normalizePaydunyaPhone(phone, country);
      } catch (error) {
        res.status(400).json({
          error: "InvalidPhone",
          message: error instanceof Error ? error.message : "Le numéro ne respecte pas le format PayDunya.",
        });
        return;
      }
    }
    let accountPeMobile: string | null = null;
    if (provider === "ACCOUNTPE" && accountPeMethod) {
      try {
        accountPeMobile = normalizeAccountPeMobile(phone, country, accountPeMethod);
      } catch (error) {
        res.status(400).json({
          error: "InvalidPhone",
          message: error instanceof Error ? error.message : "Le numéro ne respecte pas le format AccountPe.",
        });
        return;
      }
    }

    // feeBearer determines wallet debit vs phone receive
    const feeAmt      = fee.feeAmount;
    const walletDebit = feeBearer === "SENDER" ? amount + feeAmt : amount;
    const phoneAmount = feeBearer === "SENDER" ? amount           : Math.max(amount - feeAmt, 0);
    if (provider === "PAYDUNYA" && (!Number.isInteger(amount) || !Number.isInteger(phoneAmount))) {
      res.status(400).json({
        error: "InvalidAmount",
        message: "PayDunya exige un montant entier dans la devise de la route de retrait.",
      });
      return;
    }

    if (balance < walletDebit) {
      res.status(400).json({
        error: "InsufficientFunds",
        message: `Solde insuffisant (disponible : ${balance.toLocaleString("fr-FR")} ${currency}, requis : ${walletDebit.toLocaleString("fr-FR")} ${currency})`,
      });
      return;
    }

    const reference = generateReference();
    const transactionMetadata = {
      ...(metadata ?? {}),
      ...(notificationUrl ? { notificationUrl } : {}),
      ...(merchantSiteReference ? { merchantReference: merchantSiteReference } : {}),
      source: "API",
      apiKeyId: keyRow.id,
      provider,
      providerAmount: phoneAmount,
      requestedAmount: amount,
      walletDebit,
      feeBearer,
      ...(beneficiaryName ? { beneficiaryName } : {}),
      ...(afribaRoute ? {
        afribapayOrderId: reference,
        afribapayOperatorCode: afribaRoute.providerCode,
        afribapayInitiatedAt: new Date().toISOString(),
      } : {}),
    };

    // pawaPay uses the ledger reservation; legacy providers keep their existing direct debit flow.
    if (provider !== "PAWAPAY" && provider !== "ACCOUNTPE" && provider !== "PAYDUNYA" && provider !== "MESOMB" && provider !== "AFRIBAPAY") {
      await db
        .update(walletsTable)
        .set({ balance: Math.max(balance - walletDebit, 0).toFixed(2), updatedAt: new Date() })
        .where(eq(walletsTable.id, wallet.id));
    }

    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
      userId: merchantUserId,
      type:         "WITHDRAWAL",
      status:       "PENDING",
      amount:       String(walletDebit),
      fee:          String(feeAmt),
      netAmount:    String(phoneAmount),
      feeRate:      String(fee.feeRate),
      currency,
      country,
      operator,
      phone,
      reference,
      yookpayMargin: String(Math.round(amount * (feeConfig?.margin ?? 0))),
      metadata: transactionMetadata,
    });

    if (provider === "PAWAPAY" || provider === "ACCOUNTPE" || provider === "PAYDUNYA" || provider === "MESOMB" || provider === "AFRIBAPAY") {
      try {
        await reserveWithdrawal(tx!.id, wallet.id, walletDebit);
      } catch {
        await db.update(transactionsTable).set({ status: "FAILED", updatedAt: new Date() }).where(eq(transactionsTable.id, tx!.id));
        res.status(400).json({ error: "InsufficientFunds", message: "Solde insuffisant ou modifié simultanément." });
        return;
      }
    }

    logger.info({ merchantUserId, ref: reference, walletDebit, phoneAmount, provider }, "Merchant payout initiated");
    const response: Record<string, unknown> = {
      success:           true,
      reference,
      status:            "PENDING",
      amount:            walletDebit,
      phoneReceives:     phoneAmount,
      feeAmount:         feeAmt,
      feeRate:           fee.feeRate,
      currency,
      transactionId:     tx!.id,
    };

    if (provider === "AFRIBAPAY" && afribaRoute) {
      let result: AfribapayTransaction | null = null;
      let afribapayMetadata = (tx!.metadata as Record<string, unknown> | null) ?? {};
      try {
        result = await createAfribapayPayout({
          country,
          operator,
          currency,
          phoneNumber: phone,
          amount: phoneAmount,
          orderId: reference,
          referenceId: reference,
        });
      } catch (error) {
        afribapayMetadata = afribapaySubmissionFailureMetadata(afribapayMetadata, error);
        await db.update(transactionsTable).set({
          metadata: afribapayMetadata,
          updatedAt: new Date(),
        }).where(and(
          eq(transactionsTable.id, tx!.id),
          eq(transactionsTable.status, "PENDING"),
        ));
        logger.warn(
          {
            transactionId: tx!.id,
            statusCode: error instanceof AfribapayApiError ? error.statusCode : null,
            requestId: error instanceof AfribapayApiError ? error.requestId : undefined,
          },
          "Afribapay merchant payout outcome is being reconciled",
        );
        try {
          result = await getAfribapayTransactionStatus({ orderId: reference });
        } catch (statusError) {
          const lookupMetadata = afribapayStatusLookupFailureMetadata(
            afribapayMetadata,
            statusError,
          );
          afribapayMetadata = lookupMetadata;
          await db.update(transactionsTable).set({
            metadata: lookupMetadata,
            updatedAt: new Date(),
          }).where(and(
            eq(transactionsTable.id, tx!.id),
            eq(transactionsTable.status, "PENDING"),
          ));
          // Preserve the wallet reservation until the provider confirms a final state.
        }
      }
      if (result) {
        try {
          await settleAfribapayResult({ ...tx!, metadata: afribapayMetadata }, result);
        } catch (error) {
          logger.error({ transactionId: tx!.id, error }, "Afribapay merchant payout did not match its transaction");
          result = null;
        }
      }
      const [currentTx] = await db.select().from(transactionsTable)
        .where(eq(transactionsTable.id, tx!.id))
        .limit(1);
      const status = currentTx?.status ?? "PENDING";
      response["status"] = status;
      response["pending"] = status === "PENDING";
      if (result?.transaction_id) response["providerReference"] = result.transaction_id;
      response["message"] = status === "PENDING"
        ? "Demande envoyée. Le statut sera confirmé après traitement."
        : status === "SUCCESS"
        ? "Retrait confirmé."
        : "Le retrait n’a pas abouti; le montant réservé a été remboursé.";
      res.status(status === "PENDING" ? 202 : status === "FAILED" ? 422 : 201).json(response);
      return;
    }

    if (provider === "MESOMB") {
      const initialMetadata = {
        ...transactionMetadata,
        mesombInitiatedAt: new Date().toISOString(),
      };
      await db.update(transactionsTable).set({
        metadata: initialMetadata,
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx!.id));
      try {
        const result = await createMeSombPayout({
          amount: phoneAmount,
          currency,
          country,
          service: serviceId as MeSombService,
          phone,
          reference,
          customerName: beneficiaryName,
        });
        const providerTransaction = result.transaction;
        if (!providerTransaction && result.success === false) {
          await settleProviderTransaction(tx!.id, "FAILED");
          res.status(422).json({
            error: "ProviderFailed",
            message: "MeSomb a refusé le retrait. Le montant réservé a été recrédité.",
          });
          return;
        }
        const metadataWithStatus = {
          ...initialMetadata,
          mesombStatus: String(providerTransaction?.status ?? result.status ?? "PENDING").toUpperCase(),
        };
        await db.update(transactionsTable).set({
          providerReference: providerTransaction?.pk ?? null,
          metadata: metadataWithStatus,
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx!.id), eq(transactionsTable.status, "PENDING")));
        let settlement: Awaited<ReturnType<typeof settleMeSombTransaction>> | null = null;
        if (providerTransaction) {
          try {
            settlement = await settleMeSombTransaction(tx!, {
              ...providerTransaction,
              status: providerTransaction.status ?? result.status,
            });
          } catch {
            logger.warn({ reference, transactionId: tx!.id }, "MeSomb merchant payout response could not be verified; keeping wallet reservation");
          }
        }
        const finalStatus = settlement?.state === "SETTLED" ? settlement.status : "PENDING";
        response["providerReference"] = providerTransaction?.pk;
        response["status"] = finalStatus;
        response["pending"] = settlement?.state !== "SETTLED";
        if (finalStatus === "FAILED") response["success"] = false;
        response["message"] = finalStatus === "SUCCESS"
          ? "Retrait MeSomb confirmé."
          : finalStatus === "FAILED"
            ? "MeSomb a refusé le retrait. Le montant réservé a été recrédité."
            : "Retrait en cours. Le solde reste réservé jusqu’à confirmation de MeSomb.";
        res.status(finalStatus === "FAILED" ? 422 : settlement?.state === "SETTLED" ? 201 : 202).json(response);
      } catch (error) {
        const definitive = isMeSombDefinitiveFailure(error);
        const errorCode = error instanceof MeSombApiError ? error.code ?? "REQUEST_FAILED" : "REQUEST_FAILED";
        await db.update(transactionsTable).set({
          metadata: {
            ...initialMetadata,
            ...(definitive ? { mesombErrorCode: errorCode } : { mesombTransportErrorCode: errorCode }),
          },
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx!.id), eq(transactionsTable.status, "PENDING")));
        if (definitive) {
          await settleProviderTransaction(tx!.id, "FAILED");
          response["success"] = false;
          response["status"] = "FAILED";
          response["pending"] = false;
          response["message"] = "MeSomb a refusé le retrait. Le montant réservé a été recrédité.";
          res.status(422).json(response);
          return;
        }
        response["pending"] = true;
        response["message"] = "Retrait en cours de vérification. Le solde reste réservé jusqu’à confirmation de MeSomb.";
        res.status(202).json(response);
      }
      return;
    }

    if (provider === "PAWAPAY") {
      const payoutId = randomUUID();
      await db.update(transactionsTable).set({
        providerReference: payoutId,
        metadata: { ...transactionMetadata, pawaInitiatedAt: new Date().toISOString() },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx!.id));
      try {
        const result = await pawaPayout({
          amount: phoneAmount,
          currency,
          phone: normalizePawaPayPhone(phone, country),
          provider: String(serviceId),
          payoutId,
        });
        const state = pawaResultStatus(result);
        const finalStatus = state.status.toUpperCase() === "REJECTED" ? "FAILED" : pawaFinalStatus(state.status);
        await db.update(transactionsTable).set({
          providerReference: state.payoutId ?? payoutId,
          metadata: { ...transactionMetadata, pawaStatus: state.status, pawaFailureCode: state.failureReason?.failureCode },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx!.id));
        if (finalStatus) await settleProviderTransaction(tx!.id, finalStatus);
        if (finalStatus === "FAILED") {
          res.status(422).json({ error: "ProviderFailed", message: state.failureReason?.failureMessage ?? "Retrait refusé." });
          return;
        }
        response["providerReference"] = state.payoutId ?? payoutId;
        response["pending"] = true;
        res.status(201).json(response);
        return;
      } catch (error) {
        await db.update(transactionsTable).set({
          metadata: { ...transactionMetadata, pawaTransportError: error instanceof Error ? error.message : String(error) },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx!.id));
        response["pending"] = true;
        response["message"] = "Retrait en cours de réconciliation.";
        res.status(202).json(response);
        return;
      }
    }

    if (provider === "ACCOUNTPE" && accountPeMethod && accountPeMobile) {
      const accountPeMetadata = {
        ...transactionMetadata,
        accountPePayoutType: "TRANSFER",
      };
      await db.update(transactionsTable).set({
        providerReference: reference,
        metadata: accountPeMetadata,
        updatedAt: new Date(),
      }).where(and(eq(transactionsTable.id, tx!.id), eq(transactionsTable.status, "PENDING")));
      try {
        const result = await createAccountPePayout({
          country_code: country,
          beneficiary_name: beneficiaryName!,
          mobile_no: accountPeMobile,
          amount: phoneAmount,
          transaction_id: reference,
          payment_method: accountPeMethod.payment_method,
          type: isAccountPeNigeriaBank ? "CASHOUT" : "TRANSFER",
          ...(isAccountPeNigeriaBank ? { bank_code: bankCode, account_number: accountNumber } : {}),
          remarks: `Retrait marchand YookPay ${reference}`,
        });
        const providerStatus = String(result.data?.status ?? "PENDING").toUpperCase();
        const providerReference = String(result.data?.id ?? result.data?.transaction_id ?? reference);
        await db.update(transactionsTable).set({
          providerReference,
          metadata: { ...accountPeMetadata, accountPePayoutStatus: providerStatus },
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx!.id), eq(transactionsTable.status, "PENDING")));
        const finalStatus = accountPePayoutFinalStatus(result);
        if (finalStatus) await settleProviderTransaction(tx!.id, finalStatus);
        if (finalStatus === "FAILED") {
          res.status(422).json({ error: "ProviderFailed", message: "AccountPe a refusé le retrait; le solde a été remboursé." });
          return;
        }
        response["providerReference"] = providerReference;
        response["pending"] = !finalStatus;
        response["message"] = finalStatus ? "Retrait effectué." : "Retrait Mobile Money en cours de traitement.";
        res.status(201).json(response);
        return;
      } catch (accountPeErr) {
        const isDefinitiveRejection =
          accountPeErr instanceof AccountPeError &&
          typeof accountPeErr.status === "number" &&
          accountPeErr.status >= 400 &&
          accountPeErr.status < 500 &&
          ![408, 425, 429].includes(accountPeErr.status);
        const errorMessage = accountPeErr instanceof Error ? accountPeErr.message : "Erreur AccountPe";
        if (isDefinitiveRejection) {
          await db.update(transactionsTable).set({
            metadata: { ...accountPeMetadata, accountPePayoutError: errorMessage },
            updatedAt: new Date(),
          }).where(and(eq(transactionsTable.id, tx!.id), eq(transactionsTable.status, "PENDING")));
          await settleProviderTransaction(tx!.id, "FAILED");
          res.status(422).json({ error: "ProviderFailed", message: errorMessage });
          return;
        }
        await db.update(transactionsTable).set({
          metadata: { ...accountPeMetadata, accountPePayoutTransportError: errorMessage },
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx!.id), eq(transactionsTable.status, "PENDING")));
        response["pending"] = true;
        response["message"] = "Retrait en cours de vérification; le solde reste réservé jusqu’à confirmation.";
        res.status(202).json(response);
        return;
      }
    }

    if (provider === "PAYDUNYA") {
      let disburseToken = "";
      let tokenPersisted = false;
      let txWithToken = tx!;
      try {
        const created = await createPaydunyaDisbursement({
          accountAlias: paydunyaAccountAlias!,
          amount: phoneAmount,
          withdrawMode: String(serviceId),
        });
        disburseToken = typeof created.disburse_token === "string" ? created.disburse_token.trim() : "";
        if (!disburseToken) {
          throw new PaydunyaApiError("PayDunya n’a pas retourné de référence de retrait.", 502, "INVALID_DISBURSEMENT_RESPONSE");
        }
        const paydunyaMetadata = {
          ...transactionMetadata,
          paydunyaToken: disburseToken,
          paydunyaWithdrawalMode: String(serviceId),
          paydunyaStatus: "created",
        };
        txWithToken = { ...tx!, providerReference: disburseToken, metadata: paydunyaMetadata };
        const saveResult = await db.update(transactionsTable).set({
          providerReference: disburseToken,
          metadata: paydunyaMetadata,
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx!.id), eq(transactionsTable.status, "PENDING")));
        if (!affectedRows(saveResult)) {
          throw new Error("Could not persist PayDunya payout token");
        }
        tokenPersisted = true;
        try {
          await submitPaydunyaDisbursement({ disburseToken, reference });
        } catch (submitError) {
          logger.warn(
            { transactionId: tx!.id, reference, responseCode: submitError instanceof PaydunyaApiError ? submitError.responseCode : undefined },
            "PayDunya merchant payout submit response uncertain; verifying the same token",
          );
        }
      } catch (error) {
        if (!disburseToken || !tokenPersisted) {
          const code = error instanceof PaydunyaApiError
            ? error.responseCode ?? error.name
            : "REQUEST_FAILED";
          await markPaydunyaTransactionFailed(tx!, code);
          logger.error({ transactionId: tx!.id, reference, code }, "PayDunya merchant payout could not be submitted; reservation released");
          res.status(error instanceof PaydunyaApiError ? error.status ?? 502 : 502).json({
            error: "ProviderError",
            message: error instanceof Error ? error.message : "La demande de retrait PayDunya a échoué.",
          });
          return;
        }
        logger.warn({ transactionId: tx!.id, reference }, "PayDunya merchant payout remains unverified");
      }

      try {
        const result = await reconcilePaydunyaTransaction(txWithToken);
        if (result.state === "SETTLED" && result.status === "FAILED") {
          res.status(422).json({
            error: "ProviderFailed",
            message: "PayDunya a refusé le retrait; le solde réservé a été recrédité.",
          });
          return;
        }
        const [currentTx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, tx!.id))
          .limit(1);
        res.status(201).json({
          ...response,
          status: currentTx?.status ?? "PENDING",
          providerReference: disburseToken,
          pending: result.state !== "SETTLED",
          message: result.state === "SETTLED"
            ? "Retrait PayDunya effectué."
            : "Retrait en cours de traitement par PayDunya.",
        });
      } catch (error) {
        logger.warn({ transactionId: tx!.id, reference }, "PayDunya merchant payout status could not be verified; reservation retained");
        res.status(202).json({
          ...response,
          providerReference: disburseToken,
          pending: true,
          message: "Retrait en vérification. Le solde reste réservé jusqu’à confirmation de PayDunya.",
        });
      }
      return;
    }

    if (provider === "MAVIANCE") {
      let result: Awaited<ReturnType<typeof mavInitWithdrawal>>;
      try {
        result = await mavInitWithdrawal({
          serviceId: serviceId as number,
          amount: phoneAmount,
          currency,
          phone: normalizeMaviancePhone(phone, country),
          serviceNumber: getMavianceServiceNumber(country, operator, phone),
          trid: reference,
        });
      } catch (error) {
        await settleProviderTransaction(tx!.id, "FAILED");
        throw error;
      }
      const failed = isMavianceFailed(result.collect.status);
      await db.update(transactionsTable).set({
        providerReference: result.payToken,
        metadata: {
          ...transactionMetadata,
          mavInitiatedAt: new Date().toISOString(),
          mavPayToken: result.payToken,
          mavQuoteId: result.quote.quoteId,
          mavCollectStatus: result.collect.status,
          mavErrorCode: result.collect.errorCode,
          mavMessage: result.collect.message,
          mavQuoteFees: result.quote.fees,
        },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx!.id));
      if (failed) {
        await settleProviderTransaction(tx!.id, "FAILED");
        res.status(422).json({ error: "ProviderFailed", message: "Le retrait a été refusé; le solde a été remboursé." });
        return;
      }
      response["providerReference"] = result.payToken;
      res.status(201).json(response);
      return;
    }

    try {
      const pixResult = await callPixPayAirtime({
        currency,
        serviceId: serviceId as number,
        amount: phoneAmount,
        phone,
        customData: reference,
      });
      await db.update(transactionsTable).set({
        providerReference: String(pixResult.pixTransactionId ?? ""),
      }).where(eq(transactionsTable.id, tx!.id));
      response["providerReference"] = pixResult.pixTransactionId;
      res.status(201).json(response);
    } catch (error) {
      await settleProviderTransaction(tx!.id, "FAILED");
      throw error;
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    logger.error({ err, merchantUserId }, "Merchant payout error");
    res.status(500).json({ error: "PayoutFailed", message });
  }
});

// GET /api/merchant/v1/transaction/:reference
router.get("/v1/transaction/:reference", merchantApiRateLimit, async (req, res) => {
  const rawKey = (req.headers["x-api-key"] as string | undefined)?.trim();
  if (!rawKey) {
    res.status(401).json({ error: "Unauthorized", message: "En-tête x-api-key manquant." });
    return;
  }

  const merchant = await resolveMerchantFromAnyKey(rawKey).catch(() => null);
  if (!merchant) {
    res.status(401).json({ error: "Unauthorized", message: "Clé API invalide ou révoquée." });
    return;
  }
  if (await rejectUnverifiedMerchant(res, merchant.userId)) return;

  const referenceParam = req.params.reference;
  const reference = Array.isArray(referenceParam) ? referenceParam[0] ?? "" : referenceParam ?? "";
  if (!reference || !reference.startsWith("YPY-")) {
    res.status(400).json({ error: "ValidationError", message: "Référence invalide. Format attendu : YPY-XXXXXX-XXXX." });
    return;
  }

  try {
    const [tx] = await db
      .select({
        id:                transactionsTable.id,
        reference:         transactionsTable.reference,
        providerReference: transactionsTable.providerReference,
        status:            transactionsTable.status,
        type:              transactionsTable.type,
        amount:            transactionsTable.amount,
        netAmount:         transactionsTable.netAmount,
        fee:               transactionsTable.fee,
        feeRate:           transactionsTable.feeRate,
        currency:          transactionsTable.currency,
        country:           transactionsTable.country,
        operator:          transactionsTable.operator,
        phone:             transactionsTable.phone,
        metadata:          transactionsTable.metadata,
        createdAt:         transactionsTable.createdAt,
        updatedAt:         transactionsTable.updatedAt,
      })
      .from(transactionsTable)
      .where(
        and(
          eq(transactionsTable.reference, reference),
          eq(transactionsTable.userId, merchant.userId),
        )
      )
      .limit(1);

    if (!tx) {
      res.status(404).json({ error: "NotFound", message: `Transaction ${reference} introuvable ou n'appartient pas à ce compte.` });
      return;
    }

    res.json({
      success:           true,
      id:                tx.id,
      reference:         tx.reference,
      providerReference: tx.providerReference,
      status:            tx.status,
      type:              tx.type,
      amount:            Number(tx.amount),
      netAmount:         Number(tx.netAmount),
      feeAmount:         Number(tx.fee),
      feeRate:           Number(tx.feeRate ?? 0),
      currency:          tx.currency,
      country:           tx.country,
      operator:          tx.operator,
      phone:             tx.phone,
      metadata:          serializePublicTransactionMetadata(tx.metadata),
      createdAt:         tx.createdAt,
      updatedAt:         tx.updatedAt,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    logger.error({ err, merchantUserId: merchant.userId, reference }, "Merchant get transaction error");
    res.status(500).json({ error: "InternalError", message });
  }
});

// GET /api/merchant/v1/transaction/id/:transactionId
router.get("/v1/transaction/id/:transactionId", merchantApiRateLimit, async (req, res) => {
  const rawKey = (req.headers["x-api-key"] as string | undefined)?.trim();
  if (!rawKey) {
    res.status(401).json({ error: "Unauthorized", message: "En-tête x-api-key manquant." });
    return;
  }

  const merchant = await resolveMerchantFromAnyKey(rawKey).catch(() => null);
  if (!merchant) {
    res.status(401).json({ error: "Unauthorized", message: "Clé API invalide ou révoquée." });
    return;
  }
  if (await rejectUnverifiedMerchant(res, merchant.userId)) return;

  const transactionId = Number(req.params.transactionId);
  if (!Number.isSafeInteger(transactionId) || transactionId <= 0) {
    res.status(400).json({ error: "ValidationError", message: "ID de transaction invalide." });
    return;
  }

  try {
    const [tx] = await db
      .select({
        id:                transactionsTable.id,
        reference:         transactionsTable.reference,
        providerReference: transactionsTable.providerReference,
        status:            transactionsTable.status,
        type:              transactionsTable.type,
        amount:            transactionsTable.amount,
        netAmount:         transactionsTable.netAmount,
        fee:               transactionsTable.fee,
        feeRate:           transactionsTable.feeRate,
        currency:          transactionsTable.currency,
        country:            transactionsTable.country,
        operator:           transactionsTable.operator,
        phone:              transactionsTable.phone,
        metadata:           transactionsTable.metadata,
        createdAt:          transactionsTable.createdAt,
        updatedAt:          transactionsTable.updatedAt,
      })
      .from(transactionsTable)
      .where(and(
        eq(transactionsTable.id, transactionId),
        eq(transactionsTable.userId, merchant.userId),
      ))
      .limit(1);

    if (!tx) {
      res.status(404).json({ error: "NotFound", message: "Transaction introuvable ou n'appartient pas à ce compte." });
      return;
    }

    res.json({
      success: true,
      id: tx.id,
      reference: tx.reference,
      providerReference: tx.providerReference,
      status: tx.status,
      type: tx.type,
      amount: Number(tx.amount),
      netAmount: Number(tx.netAmount),
      feeAmount: Number(tx.fee),
      feeRate: Number(tx.feeRate ?? 0),
      currency: tx.currency,
      country: tx.country,
      operator: tx.operator,
      phone: tx.phone,
      metadata: serializePublicTransactionMetadata(tx.metadata),
      createdAt: tx.createdAt,
      updatedAt: tx.updatedAt,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    logger.error({ err, merchantUserId: merchant.userId, transactionId }, "Merchant get transaction by ID error");
    res.status(500).json({ error: "InternalError", message });
  }
});

export default router;
