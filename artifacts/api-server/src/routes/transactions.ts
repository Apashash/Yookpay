import { Router } from "express";
import { affectedRows } from "../lib/dbResult";
import { db, pgQuery, insertAndSelect } from "@workspace/db";
import { transactionsTable, walletsTable, userFeesTable, walletLedgerTable } from "@workspace/db/schema";
import { eq, and, desc, count } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { authMiddleware, type AuthRequest } from "../middlewares/authMiddleware";
import { publicReadRateLimit, transactionRateLimit } from "../middlewares/rateLimitMiddleware";
import { requireVerification } from "../middlewares/verificationMiddleware";
import { assertIziPayConfigured, createIziDirectCharge, createIziPayout, IziPayApiError, USDT_NETWORKS } from "../lib/izichangepay";
import { reconcileIziPayTransaction } from "../lib/izipayReconciliation";
import { finalizeIziPayTransaction, updatePendingIziPayMetadata } from "../lib/izipaySettlement";
import { convertCurrency, convertCurrencyIfAvailable, getRateFromUsd } from "../lib/fxRates";
import {
  convertWithAdminRate,
  getConfiguredMinimumExchangeAmount,
  getEffectiveRate,
  getExchangeFeeRate,
} from "../lib/adminRates";
import {
  calculateFee,
  calculateFeeWithRate,
  includeTaxInMerchantFee,
  generateReference,
  CURRENCY_MAP,
  type Country,
  type Operator,
  type TransactionType,
} from "../services/feeService";
import { getDefaultMargin } from "../lib/marginCache";
import { getGlobalOperatorFeeBreakdown, isGlobalOperatorEnabled } from "../lib/globalOperatorFees";
import { parseUserOperatorMargin } from "../lib/userOperatorMargins";
import { isSafePaymentReturnUrl } from "../lib/paymentReturnUrl";
import {
  getPixPayDocumentedServiceId,
  isPixPayDocumentedRouteImplemented,
} from "../lib/pixpay-catalog";

import {
  callPixPayAirtime,
  confirmQmoney,
  getOperatorFlow,
  getPixPayTransactionStatus,
  preservePixPayPhone,
  type PixPayCallParams,
} from "../lib/pixpay";
import {
  initiateDeposit as mavInitDeposit,
  initiateWithdrawal as mavInitWithdrawal,
  verifyTx as mavVerifyTx,
  normalizeMaviancePhone,
  getMavianceServiceNumber,
  claimMavianceVerifySlot,
  getMavianceIpnUrl,
  isMavianceSuccess,
  isMavianceFailed,
  MavianceApiError,
} from "../lib/maviance";
import { placeOrder as enkapPlaceOrder, getOrderStatusByReference as enkapStatus, isEnkapSuccess, isEnkapFailed } from "../lib/enkap";
import { usersTable } from "@workspace/db/schema";
import { z } from "zod";
import { randomInt, randomUUID } from "crypto";
import { reserveWithdrawal, settleProviderTransaction } from "../lib/walletSettlement";
import { getOrCreateWallet } from "../lib/wallets";
import { createAdminNotification, createNotification } from "../lib/notify";
import { initiateDeposit as pawaDeposit, initiatePayout as pawaPayout, getDepositStatus as pawaDepositStatus, getPayoutStatus as pawaPayoutStatus, normalizePawaPayPhone, pawaFinalStatus, pawaResultStatus } from "../lib/pawapay";
import { buildTxPayload, dispatchWebhook, getNotificationUrl } from "../lib/webhookDispatch";
import { getWebhookSigningSecretForMerchant, postSignedWebhook } from "../lib/secureWebhookTarget";
import {
  accountPePayoutFinalStatus,
  AccountPeError,
  createAccountPePayout,
  createAccountPePaymentRequest,
  getAccountPePayoutStatus,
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
import { reconcileMeSombTransaction, settleMeSombTransaction } from "../lib/mesombSettlement";
import {
  createAfribapayPayin,
  createAfribapayPayout,
  AfribapayApiError,
  afribapaySubmissionFailureMetadata,
  afribapayStatusLookupFailureMetadata,
  getAfribapayProviderErrorDetails,
  getAfribapayRoute,
  getAfribapayTransactionStatus,
  isAfribapayStatusLookupNotFound,
  isAfribapayConfigured,
  requestAfribapayWalletOtp,
  type AfribapayTransaction,
} from "../lib/afribapay";
import { settleAfribapayResult } from "../lib/afribapaySettlement";
import {
  extractMerchantSiteReference,
  isApiPaymentMetadata,
  serializePublicTransactionMetadata,
} from "../lib/publicTransactionMetadata";
import {
  getProviderInsufficientBalanceEvidence,
  getProviderPayoutRequestReference,
  markProviderPayoutManualPending,
} from "../lib/payoutRetryState";
import { getConfiguredProviderForRoute } from "../lib/providerRouting";
import { calculateConversionAmounts, resolveConversionFeePair } from "../lib/conversionFeeMath";
import { getConversionFeeRates } from "../lib/conversionFeeRules";
import { getAvailableOperatorMap, toCustomerOperatorAvailability } from "./services";
import { getTransactionMinimum, getTransactionMinimums } from "../lib/transactionMinimums";

const EXCHANGE_FIAT_CURRENCIES = ["XAF", "XOF", "CDF", "GMD", "GNF"] as const;
const DIRECT_EXCHANGE_CURRENCIES = new Set(["XAF", "XOF", "CDF", "USDT"]);
const CFA_CURRENCIES = new Set(["XAF", "XOF"]);

const OPERATOR_LABELS: Record<string, string> = {
  MTN:      "MTN Mobile Money",
  ORANGE:   "Orange Money",
  MOOV:     "Moov Money",
  WAVE:     "Wave",
  AIRTEL:   "Airtel Money",
  VODACOM:  "M-Pesa (Vodacom)",
  AFRICELL: "Africell Money",
  QMONEY:   "QMoney",
  CELLCOM:  "Cellcom Money",
  MIX:      "Mix",
  FREE:     "Free Money",
  TOGOCEL:  "T-Money (Togocel)",
};

const GLOBAL_COUNTRY = "ZZ";
const GLOBAL_OPERATOR = "GLOBAL";

function getDirectExchangeCurrency(countryCode: string): string | undefined {
  return countryCode === GLOBAL_COUNTRY ? "USDT" : CURRENCY_MAP[countryCode as Country];
}

function getDirectExchangeWalletLabel(countryCode: string, currency: string): string {
  return countryCode === GLOBAL_COUNTRY ? "Portefeuille USDT" : `Portefeuille ${countryCode}.${currency}`;
}

async function calculateDirectExchangeQuote(
  fromCurrency: string,
  toCurrency: string,
  amount: number,
) {
  const feeRates = await getConversionFeeRates(fromCurrency, toCurrency);
  if (!feeRates) throw new Error(`Aucun tarif de conversion pour ${fromCurrency}/${toCurrency}`);

  let rate: number;
  if (
    fromCurrency === toCurrency ||
    (CFA_CURRENCIES.has(fromCurrency) && CFA_CURRENCIES.has(toCurrency))
  ) {
    // The two CFA zones share the same nominal unit for this internal exchange.
    rate = 1;
  } else if (fromCurrency === "USDT" || toCurrency === "USDT") {
    rate = await getEffectiveRate(fromCurrency, toCurrency);
  } else {
    const liveRate = await convertCurrencyIfAvailable(1, fromCurrency, toCurrency);
    if (liveRate === null || !Number.isFinite(liveRate) || liveRate <= 0) {
      throw new Error(`Taux de marché indisponible pour ${fromCurrency}/${toCurrency}`);
    }
    rate = liveRate;
  }

  const amounts = calculateConversionAmounts(
    amount,
    rate,
    feeRates.providerFeeRate,
    feeRates.yookpayMarginRate,
  );
  return {
    pair: feeRates.pair,
    fromCurrency,
    toCurrency,
    amount,
    rate,
    providerFeeRate: feeRates.providerFeeRate,
    marginRate: feeRates.yookpayMarginRate,
    feeRate: feeRates.feeRate,
    ...amounts,
  };
}

// Provider fees stay global; the account can customize only its margin.
async function getUserOperatorFeeRate(
  userId: number,
  country: string,
  operator: string,
  type: "DEPOSIT" | "WITHDRAWAL",
): Promise<{ total: number; pixpay: number; margin: number } | undefined> {
  try {
    const [result, provider] = await Promise.all([
      pgQuery<{
      pixpay_deposit: string; pixpay_withdrawal: string;
      margin_deposit: string | null; margin_withdrawal: string | null;
    }>(
      "SELECT pixpay_deposit, pixpay_withdrawal, margin_deposit, margin_withdrawal FROM user_operator_fees WHERE user_id = $1 AND country = $2 AND operator = $3",
      [userId, country, operator]
      ),
      getConfiguredProviderForRoute(country, operator, type, userId),
    ]);
    const globalFee = await getGlobalOperatorFeeBreakdown(country, operator, type, provider);
    if (!globalFee) return undefined;
    const saved = result.rows[0];
    const customMargin = saved
      ? parseUserOperatorMargin(type === "DEPOSIT" ? saved.margin_deposit : saved.margin_withdrawal)
      : null;
    const margin = customMargin ?? globalFee.margin;
    return { total: globalFee.providerFee + margin, pixpay: globalFee.providerFee, margin };
  } catch {
    return undefined;
  }
}

// Look up the effective fee rate for a user (specific > global > undefined=default)
async function getUserFeeRate(
  userId: number,
  country: string,
  operator: string,
  type: TransactionType,
): Promise<number | undefined> {
  const overrides = await db
    .select()
    .from(userFeesTable)
    .where(eq(userFeesTable.userId, userId));

  let specific: number | undefined;
  let global: number | undefined;

  for (const o of overrides) {
    if (o.transactionType !== type) continue;
    if (o.country === country && o.operator === operator) {
      specific = parseFloat(o.rate);
    } else if (o.country === GLOBAL_COUNTRY && o.operator === GLOBAL_OPERATOR) {
      global = parseFloat(o.rate);
    }
  }

  return specific ?? global;
}

const router = Router();

function formatTx(t: {
  id: number;
  userId: number;
  type: string;
  status: string;
  amount: string;
  fee: string;
  netAmount: string;
  currency: string;
  country: string | null;
  operator: string | null;
  phone: string | null;
  reference: string;
  feeRate: string | null;
  metadata: unknown;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: t.id,
    userId: t.userId,
    type: t.type,
    status: t.status,
    amount: parseFloat(t.amount),
    fee: parseFloat(t.fee),
    netAmount: parseFloat(t.netAmount),
    currency: t.currency,
    country: t.country ?? null,
    operator: t.operator ?? null,
    phone: t.phone ?? null,
    reference: t.reference,
    feeRate: t.feeRate ? parseFloat(t.feeRate) : null,
    isApiPayment: isApiPaymentMetadata(t.metadata),
    merchantReference: extractMerchantSiteReference(t.metadata),
    metadata: serializePublicTransactionMetadata(t.metadata),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

async function markManualBalanceWithdrawal(
  transactionId: number,
  provider: string,
  reference: string,
  metadata: Record<string, unknown>,
  providerResponse: unknown,
  providerReference?: string | null,
): Promise<Record<string, unknown> | null> {
  const evidence = getProviderInsufficientBalanceEvidence(providerResponse);
  if (!evidence.isInsufficientBalance) return null;

  const nextMetadata = markProviderPayoutManualPending(metadata, {
    provider,
    reference,
    evidence,
    providerReference,
  });
  await db.update(transactionsTable)
    .set({ metadata: nextMetadata, updatedAt: new Date() })
    .where(and(
      eq(transactionsTable.id, transactionId),
      eq(transactionsTable.status, "PENDING"),
    ));
  return nextMetadata;
}

// GET /transactions
router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  const page = parseInt(String(req.query.page ?? "1"));
  const limit = Math.min(parseInt(String(req.query.limit ?? "20")), 100);
  const offset = (page - 1) * limit;
  const statusFilter = req.query.status as string | undefined;
  const currencyFilter = req.query.currency as string | undefined;
  const countryFilter = req.query.country as string | undefined;
  const searchFilter = String(req.query.search ?? "").trim();

  try {
    const conditions = [eq(transactionsTable.userId, req.userId!)];
    if (statusFilter) conditions.push(eq(transactionsTable.status, statusFilter));
    if (currencyFilter) conditions.push(eq(transactionsTable.currency, currencyFilter));
    if (countryFilter) conditions.push(eq(transactionsTable.country, countryFilter));
    if (searchFilter) {
      const pattern = `%${searchFilter}%`;
      conditions.push(sql`(
        ${transactionsTable.reference} LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.merchantReference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.merchant_reference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.externalReference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.external_reference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.orderId')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.order_id')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.siteReference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.site_reference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.clientReference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.client_reference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.orderRef')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.order_ref')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.orderNumber')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.order_number')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.invoiceId')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.invoice_id')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.reference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.ref')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.transactionReference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.transaction_reference')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.merchantTransactionId')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.merchant_transaction_id')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.customRef')) LIKE ${pattern}
        OR JSON_UNQUOTE(JSON_EXTRACT(${transactionsTable.metadata}, '$.custom_ref')) LIKE ${pattern}
      )`);
    }

    const where = and(...conditions);

    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(transactionsTable)
        .where(where)
        .orderBy(desc(transactionsTable.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() }).from(transactionsTable).where(where),
    ]);

    res.json({
      transactions: rows.map(formatTx),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    req.log.error({ err }, "Get transactions error");
    res.status(500).json({ error: "InternalError", message: "Failed to fetch transactions" });
  }
});

// GET /transactions/crypto-min-amount — YookPay's minimum direct-charge amount
router.get("/minimums", publicReadRateLimit, async (_req, res) => {
  try {
    const minimums = await getTransactionMinimums();
    res.json({
      minimums: Object.fromEntries(
        Object.entries(minimums).map(([currency, value]) => [
          currency,
          { deposit: value.deposit, withdrawal: value.withdrawal },
        ]),
      ),
    });
  } catch {
    res.status(503).json({ error: "ConfigurationUnavailable", message: "Les minimums de transaction sont indisponibles." });
  }
});

router.get("/crypto-min-amount", publicReadRateLimit, async (_req, res) => {
  try {
    res.json({
      minAmount: await getTransactionMinimum("USDT", "DEPOSIT"),
      minWithdrawalAmount: await getTransactionMinimum("USDT", "WITHDRAWAL"),
      currency: "USDT",
      networks: USDT_NETWORKS,
    });
  } catch {
    res.status(503).json({ error: "ConfigurationUnavailable", message: "Le minimum USDT est indisponible." });
  }
});

// GET /transactions/fx-rate?from=XAF&to=USDT&amount=1000
router.get("/conversion-quote", authMiddleware, async (req: AuthRequest, res) => {
  const parse = z.object({
    fromCountry: z.string().length(2).transform((value) => value.toUpperCase()),
    toCountry: z.string().length(2).transform((value) => value.toUpperCase()),
    amount: z.coerce.number().min(0.01).multipleOf(0.01).max(1_000_000_000),
  }).safeParse(req.query);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Pays source, pays de destination ou montant invalide." });
    return;
  }

  const { fromCountry, toCountry, amount } = parse.data;
  const fromCurrency = getDirectExchangeCurrency(fromCountry);
  const toCurrency = getDirectExchangeCurrency(toCountry);
  if (
    fromCountry === toCountry ||
    !fromCurrency ||
    !toCurrency ||
    !DIRECT_EXCHANGE_CURRENCIES.has(fromCurrency) ||
    !DIRECT_EXCHANGE_CURRENCIES.has(toCurrency)
  ) {
    res.status(400).json({ error: "UnsupportedConversion", message: "Cette conversion entre pays n’est pas disponible." });
    return;
  }
  if (!resolveConversionFeePair(fromCurrency, toCurrency)) {
    res.status(400).json({ error: "UnsupportedConversion", message: "Cette paire de conversion n’est pas configurée." });
    return;
  }

  try {
    const [sourceWallet] = await db.select().from(walletsTable).where(and(
      eq(walletsTable.userId, req.userId!),
      eq(walletsTable.currency, fromCurrency),
      eq(walletsTable.country, fromCountry),
    )).limit(1);
    if (!sourceWallet) {
      res.status(404).json({ error: "WalletNotFound", message: `${getDirectExchangeWalletLabel(fromCountry, fromCurrency)} introuvable.` });
      return;
    }

    const quote = await calculateDirectExchangeQuote(fromCurrency, toCurrency, amount);
    const minimumAmount = await getConfiguredMinimumExchangeAmount(fromCurrency);
    const [destinationWallet] = await db.select({ id: walletsTable.id }).from(walletsTable).where(and(
      eq(walletsTable.userId, req.userId!),
      eq(walletsTable.currency, toCurrency),
      eq(walletsTable.country, toCountry),
    )).limit(1);
    res.json({
      ...quote,
      minimumAmount,
      fromCountry,
      toCountry,
      sourceBalance: Number(sourceWallet.balance),
      sourceLockedBalance: Number(sourceWallet.lockedBalance ?? "0"),
      sourceAvailableBalance: Math.max(0, Number(sourceWallet.balance) - Number(sourceWallet.lockedBalance ?? "0")),
      destinationWalletExists: Boolean(destinationWallet),
    });
  } catch (err) {
    req.log.error({ err, fromCountry, toCountry }, "Direct conversion quote error");
    res.status(503).json({ error: "ConversionUnavailable", message: "Impossible de calculer cette conversion pour le moment." });
  }
});

router.get("/fx-rate", authMiddleware, async (req: AuthRequest, res) => {
  const { from, to, amount } = req.query as { from?: string; to?: string; amount?: string };
  if (!from || !to) {
    res.status(400).json({ error: "ValidationError", message: "from and to required" });
    return;
  }
  try {
    const amt = parseFloat(amount ?? "1");
    const converted = await convertWithAdminRate(amt, from, to);
    const usdRate = await getRateFromUsd(from);
    const minAmount = await getConfiguredMinimumExchangeAmount(from);
    const effectiveRate = await getEffectiveRate(from, to);
    const conversionFees = await getConversionFeeRates(from, to);
    const feeRate = conversionFees?.feeRate ?? await getExchangeFeeRate();
    res.json({
      from,
      to,
      amount: amt,
      converted,
      rate: effectiveRate,
      usdRate,
      minAmount,
      feeRate,
      providerFeeRate: conversionFees?.providerFeeRate ?? feeRate,
      marginRate: conversionFees?.yookpayMarginRate ?? 0,
    });
  } catch {
    res.status(500).json({ error: "InternalError", message: "FX rate unavailable" });
  }
});

// GET /transactions/usdt-fee-rates
// Returns this user's effective USDT deposit and withdrawal fee rates
router.get("/usdt-fee-rates", authMiddleware, async (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  const depositRate  = (await getUserFeeRate(req.userId!, "USDT", "IZICHANGE", "DEPOSIT"))  ?? 0.02;
  const withdrawRate = (await getUserFeeRate(req.userId!, "USDT", "CRYPTO",      "WITHDRAWAL")) ?? 0.02;
  res.json({ depositRate, withdrawRate });
});

// GET /transactions/:id  — status polling endpoint
router.get("/:id", authMiddleware, async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "ValidationError", message: "Invalid transaction id" });
    return;
  }
  try {
    const [tx] = await db
      .select()
      .from(transactionsTable)
      .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, req.userId!)))
      .limit(1);
    if (!tx) {
      res.status(404).json({ error: "NotFound", message: "Transaction not found" });
      return;
    }

    // Auto-sync pending provider transactions using their documented identifiers.
    const txMetaForSync = (tx.metadata as Record<string, unknown> | null) ?? {};
    const txProviderForSync = String(txMetaForSync.provider ?? "PIXPAY").toUpperCase();
        const isManualRetryInFlight =
          tx.type === "WITHDRAWAL" &&
          typeof txMetaForSync.providerActiveRetryReference === "string" &&
          txMetaForSync.providerActiveRetryReference.length > 0;
    if (
      tx.status === "PENDING" &&
      txMetaForSync.providerManualPending !== true &&
      txMetaForSync.providerRetryState !== "SUBMITTING" &&
      (
        tx.providerReference ||
        ["AFRIBAPAY", "MESOMB", "PAYDUNYA", "MAVIANCE"].includes(txProviderForSync)
      )
    ) {
      try {
        const meta     = txMetaForSync;
        const txProv   = txProviderForSync;
        let   newStatus: "SUCCESS" | "FAILED" | null = null;
        let   syncMeta: Record<string, unknown> = {};

        if (txProv === "IZICHANGE") {
          const reconciliation = await reconcileIziPayTransaction(tx);
          if (reconciliation.finalStatus) {
            await finalizeIziPayTransaction(
              tx.id,
              reconciliation.finalStatus,
              reconciliation.metadataPatch,
              reconciliation.depositAmounts,
            );
          } else {
            await updatePendingIziPayMetadata(tx.id, reconciliation.metadataPatch);
          }
          const [updated] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          if (updated) {
            res.json(formatTx(updated));
            return;
          }
        } else if (txProv === "MAVIANCE_ENKAP") {
          // e-nkap card payment: query status by merchant reference
          const enkapRes = await enkapStatus(tx.reference);
          if (enkapRes && typeof enkapRes.paymentStatus === "string") {
            if (isEnkapSuccess(enkapRes.paymentStatus)) { newStatus = "SUCCESS"; }
            else if (isEnkapFailed(enkapRes.paymentStatus)) { newStatus = "FAILED"; }
            syncMeta = { enkapStatusSynced: enkapRes.paymentStatus, syncedAt: new Date().toISOString() };
            req.log.info({ txId: tx.id, enkapStatus: enkapRes.paymentStatus, newStatus }, "Auto-sync from e-nkap status check");
          }
        } else if (txProv === "MAVIANCE") {
          // The supplied Mobile Money collection verifies CASHIN/CASHOUT
          // transactions with the integrator trid.
          const mavOperation = tx.type === "WITHDRAWAL" ? "CASHIN" : "CASHOUT";
          const mavInitiatedAt =
            typeof meta["mavInitiatedAt"] === "string" ? meta["mavInitiatedAt"] :
            typeof meta["initiatedAt"] === "string" ? meta["initiatedAt"] :
            undefined;
          const canVerify = await claimMavianceVerifySlot(tx.id, mavOperation, mavInitiatedAt);
          const payoutReference = getProviderPayoutRequestReference(meta, tx.reference);
          const mavStatus = canVerify ? await mavVerifyTx(payoutReference) : null;
          if (mavStatus) {
            if (isMavianceSuccess(mavStatus.status)) { newStatus = "SUCCESS"; }
            else if (isMavianceFailed(mavStatus.status))  { newStatus = "FAILED";  }
            syncMeta = {
              mavStatusSynced: mavStatus.status,
              mavErrorCode: mavStatus.errorCode,
              mavMessage: mavStatus.message,
              syncedAt: new Date().toISOString(),
            };
            req.log.info({ txId: tx.id, mavStatus: mavStatus.status, trid: payoutReference, newStatus }, "Auto-sync from Maviance verifyTx");
          }
        } else if (txProv === "PAWAPAY") {
          if (!tx.providerReference) {
            res.json(formatTx(tx));
            return;
          }
          const pawaStatus = tx.type === "WITHDRAWAL"
            ? await pawaPayoutStatus(tx.providerReference)
            : await pawaDepositStatus(tx.providerReference);
          const state = pawaResultStatus(pawaStatus);
          newStatus = pawaFinalStatus(state.status);
          syncMeta = { pawaStatusSynced: state.status, syncedAt: new Date().toISOString() };
        } else if (txProv === "AFRIBAPAY") {
          const lookupPaused = tx.type === "WITHDRAWAL" && isAfribapayStatusLookupNotFound(meta);
          const lastCheckedAt = Date.parse(String(
            tx.type === "WITHDRAWAL"
              ? meta.afribapayStatusCheckAttemptedAt ?? meta.afribapayLastVerifiedAt ?? ""
              : meta.afribapayLastVerifiedAt ?? "",
          ));
          if (!lookupPaused && (!Number.isFinite(lastCheckedAt) || Date.now() - lastCheckedAt >= 30_000)) {
            const orderId = String(meta.afribapayOrderId ?? tx.reference);
            try {
              const result = await getAfribapayTransactionStatus({ orderId });
              await settleAfribapayResult(tx, result);
              const [updated] = await db.select().from(transactionsTable)
                .where(eq(transactionsTable.id, tx.id))
                .limit(1);
              if (updated) { res.json(formatTx(updated)); return; }
            } catch (statusError) {
              if (tx.type !== "WITHDRAWAL") throw statusError;
              const checkedAt = new Date();
              const lookupMetadata = afribapayStatusLookupFailureMetadata(meta, statusError, checkedAt);
              await db.update(transactionsTable).set({
                metadata: lookupMetadata,
                updatedAt: checkedAt,
              }).where(and(
                eq(transactionsTable.id, tx.id),
                eq(transactionsTable.status, "PENDING"),
              ));
            }
          }
        } else if (txProv === "MESOMB") {
          await reconcileMeSombTransaction(tx);
          const [updated] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          if (updated) {
            res.json(formatTx(updated));
            return;
          }
        } else if (txProv === "PAYDUNYA") {
          if (!tx.providerReference) {
            res.json(formatTx(tx));
            return;
          }
          await reconcilePaydunyaTransaction(tx);
          const [updated] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          if (updated) {
            res.json(formatTx(updated));
            return;
          }
        } else if (txProv === "ACCOUNTPE" && tx.type === "WITHDRAWAL") {
          const lastSyncedAt = Date.parse(String(meta.accountPePayoutStatusSyncedAt ?? ""));
          if (!Number.isFinite(lastSyncedAt) || Date.now() - lastSyncedAt >= 60_000) {
            const accountPeStatus = await getAccountPePayoutStatus(
              getProviderPayoutRequestReference(meta, tx.reference),
            );
            const providerStatus = String(accountPeStatus.data?.status ?? "").toUpperCase();
            newStatus = accountPePayoutFinalStatus(accountPeStatus);
            syncMeta = {
              accountPePayoutStatusSynced: providerStatus,
              accountPePayoutStatusSyncedAt: new Date().toISOString(),
            };
            if (!newStatus) {
              await db.update(transactionsTable)
                .set({ metadata: { ...meta, ...syncMeta }, updatedAt: new Date() })
                .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
            }
          }
        } else {
          // PixPay: verify by transaction ID
          if (!tx.providerReference) {
            res.json(formatTx(tx));
            return;
          }
          const pixStatus = await getPixPayTransactionStatus(tx.providerReference, tx.currency);
          if (pixStatus) {
            if (pixStatus.isSuccess) { newStatus = "SUCCESS"; }
            else if (pixStatus.isFailed) { newStatus = "FAILED"; }
            syncMeta = { pixStateSynced: pixStatus.state, syncedAt: new Date().toISOString() };
            req.log.info({ txId: tx.id, pixStatus: pixStatus.state, newStatus }, "Auto-sync from PixPay status check");
          }
        }

        if (newStatus) {
          if (
            txProv === "PAWAPAY" ||
            (txProv === "ACCOUNTPE" && tx.type === "WITHDRAWAL") ||
            isManualRetryInFlight
          ) {
            const settled = await settleProviderTransaction(tx.id, newStatus);
            if (settled && isManualRetryInFlight) {
              const settledAt = new Date();
              const [settledTx] = await db.select().from(transactionsTable)
                .where(eq(transactionsTable.id, tx.id))
                .limit(1);
              const settledMetadata = {
                ...((settledTx?.metadata as Record<string, unknown> | null) ?? txMetaForSync),
                ...syncMeta,
              };
              await db.update(transactionsTable).set({
                metadata: settledMetadata,
                updatedAt: settledAt,
              }).where(and(
                eq(transactionsTable.id, tx.id),
                eq(transactionsTable.status, newStatus),
              ));
              const [finalTx] = await db.select().from(transactionsTable)
                .where(eq(transactionsTable.id, tx.id))
                .limit(1);
              dispatchWebhook(
                tx.userId,
                buildTxPayload(finalTx ?? { ...tx, status: newStatus, metadata: settledMetadata, updatedAt: settledAt }),
                getNotificationUrl(settledMetadata),
              );
              await createNotification(
                tx.userId,
                "WITHDRAWAL",
                newStatus === "SUCCESS" ? "Retrait confirmé ✓" : "Retrait échoué",
                newStatus === "SUCCESS"
                  ? `Votre retrait de ${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} a été effectué avec succès.`
                  : `Votre retrait de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} a échoué. Le montant réservé a été recrédité.`,
                tx.id,
              );
            }
            if (txProv === "ACCOUNTPE" && settled) {
              const metadata = { ...meta, ...syncMeta };
              await db.update(transactionsTable)
                .set({ metadata, updatedAt: new Date() })
                .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, newStatus)));
              dispatchWebhook(
                tx.userId,
                buildTxPayload({ ...tx, status: newStatus, updatedAt: new Date() }),
                getNotificationUrl(metadata),
              );
            }
            const [updated] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, id)).limit(1);
            if (updated) { res.json(formatTx(updated)); return; }
          }
          const syncResult = await db
            .update(transactionsTable)
            .set({
              status: newStatus,
              metadata: { ...meta, ...syncMeta },
              updatedAt: new Date(),
            })
            .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));

          // Only touch wallet if this UPDATE actually claimed the row (prevents double-credit race)
          const rowClaimed = affectedRows(syncResult) > 0;

          if (rowClaimed && newStatus === "SUCCESS" && (tx.type === "DEPOSIT" || tx.type === "CARD_DEPOSIT")) {
            const wallet = await getOrCreateWallet(tx.userId, tx.currency, tx.country);
            if (wallet) {
              const credit = parseFloat(tx.netAmount);
              await db.update(walletsTable)
                .set({ balance: (parseFloat(wallet.balance) + credit).toFixed(2), updatedAt: new Date() })
                .where(eq(walletsTable.id, wallet.id));
              req.log.info({ txId: tx.id, credit, currency: tx.currency }, "Auto-sync DEPOSIT credited wallet");
            }
          } else if (rowClaimed && newStatus === "FAILED" && tx.type === "WITHDRAWAL") {
            const wallet = await getOrCreateWallet(tx.userId, tx.currency, tx.country);
            if (wallet) {
              const refund = parseFloat(tx.netAmount) + parseFloat(tx.fee);
              await db.update(walletsTable)
                .set({ balance: (parseFloat(wallet.balance) + refund).toFixed(2), updatedAt: new Date() })
                .where(eq(walletsTable.id, wallet.id));
              req.log.info({ txId: tx.id, refund, currency: tx.currency }, "Auto-sync WITHDRAWAL FAILED refunded wallet");
            }
          }

          // Re-fetch the updated transaction
          const [updated] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, id)).limit(1);
          if (updated) { res.json(formatTx(updated)); return; }
        }
      } catch (syncErr) {
        req.log.warn({ syncErr, txId: tx.id }, "Auto-sync failed — returning current status");
      }
    }

    res.json(formatTx(tx));
  } catch (err) {
    req.log.error({ err }, "Get transaction by id error");
    res.status(500).json({ error: "InternalError", message: "Failed to fetch transaction" });
  }
});

// POST /transactions/fee-preview
router.post("/fee-preview", authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    amount: z.number().positive(),
    country: z.string().min(2),
    operator: z.string().min(2),
    type: z.enum(["DEPOSIT", "WITHDRAWAL", "TRANSFER"]),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Invalid fee preview parameters" });
    return;
  }

  const { amount, country, operator, type } = parse.data;
  try {
    // This endpoint only estimates fees; route eligibility is checked when the
    // customer submits the deposit or withdrawal.
    const opBreakdown = (type === "DEPOSIT" || type === "WITHDRAWAL")
      ? await getUserOperatorFeeRate(req.userId!, country, operator, type)
      : undefined;
    const legacyRate = opBreakdown !== undefined ? undefined : await getUserFeeRate(req.userId!, country, operator, type as TransactionType);
    const userRate = opBreakdown?.total ?? legacyRate;
    const breakdown = userRate !== undefined
      ? calculateFeeWithRate(amount, country as Country, operator as Operator, type as TransactionType, userRate)
      : calculateFee(amount, country as Country, operator as Operator, type as TransactionType);
    res.json(breakdown);
  } catch (err) {
    req.log.error({ err }, "Fee preview error");
    res.status(400).json({ error: "BadRequest", message: "Cannot calculate fee for this combination" });
  }
});

// Helper: get PixPay service_id for operator+country+currency+type
// Country-specific entry takes priority over NULL (global) entries.
async function getPixPayServiceId(
  operator: string,
  currency: string,
  type: "DEPOSIT" | "WITHDRAWAL",
  country?: string,
): Promise<number | null> {
  if (process.env["PIXPAY_ENV"] !== "production" && country) {
    const documentedTestId = getPixPayDocumentedServiceId(country, operator, type);
    if (documentedTestId !== null) return documentedTestId;
  }

  try {
    const result = await db.execute(
      sql`SELECT service_id FROM pixpay_services
          WHERE operator = ${operator.toUpperCase()}
            AND currency = ${currency.toUpperCase()}
            AND type = ${type}
            AND active = true
            AND (country = ${country?.toUpperCase() ?? null} OR country IS NULL)
          ORDER BY (country IS NOT NULL) DESC
          LIMIT 1`,
    );
    if (result.rows.length > 0) {
      const sid = parseInt(String((result.rows[0] as { service_id: unknown }).service_id));
      return sid > 0 ? sid : null;
    }
  } catch {
    // table may not exist yet - ignore
  }
  return null;
}

// Helper: get platform_config value
async function getPlatformConfig(key: string): Promise<string | null> {
  try {
    const result = await db.execute(
      sql`SELECT value FROM platform_config WHERE key = ${key} LIMIT 1`,
    );
    if (result.rows.length > 0) return String((result.rows[0] as { value: unknown }).value);
  } catch {
    // ignore
  }
  return null;
}

// Helper: get Maviance service_id for operator+country+currency+type
async function getMavianceServiceId(
  operator: string,
  currency: string,
  type: "DEPOSIT" | "WITHDRAWAL" | "CARD",
  country?: string,
): Promise<number | null> {
  try {
    const result = await db.execute(
      sql`SELECT service_id FROM maviance_services
          WHERE operator = ${operator.toUpperCase()}
            AND currency = ${currency.toUpperCase()}
            AND type = ${type}
            AND active = true
            AND (country = ${country?.toUpperCase() ?? null} OR country IS NULL)
          ORDER BY (country IS NOT NULL) DESC
          LIMIT 1`,
    );
    if (result.rows.length > 0) {
      const sid = parseInt(String((result.rows[0] as { service_id: unknown }).service_id));
      return sid > 0 ? sid : null;
    }
  } catch {
    // table may not exist yet - ignore
  }
  return null;
}
async function getPawaPayProviderCode(operator: string, currency: string, type: "DEPOSIT" | "WITHDRAWAL", country: string): Promise<string | null> {
  try {
    const result = await db.execute(sql`SELECT provider_code FROM pawapay_services
      WHERE operator=${operator.toUpperCase()} AND currency=${currency.toUpperCase()} AND type=${type}
      AND country=${country.toUpperCase()} AND active=true LIMIT 1`);
    return result.rows[0] ? String((result.rows[0] as { provider_code: unknown }).provider_code) : null;
  } catch { return null; }
}

router.post("/pixpay/qmoney/confirm", authMiddleware, transactionRateLimit, async (req: AuthRequest, res) => {
  const parsed = z.object({
    transactionId: z.number().int().positive(),
    otp: z.string().trim().min(1).max(32),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ValidationError", message: "Un identifiant de transaction et le code QMoney sont requis." });
    return;
  }

  try {
    const [tx] = await db
      .select()
      .from(transactionsTable)
      .where(and(
        eq(transactionsTable.id, parsed.data.transactionId),
        eq(transactionsTable.userId, req.userId!),
      ))
      .limit(1);
    if (!tx) {
      res.status(404).json({ error: "NotFound", message: "Transaction introuvable." });
      return;
    }

    const metadata = tx.metadata ?? {};
    if (
      tx.type !== "DEPOSIT" ||
      tx.country !== "GM" ||
      tx.operator !== "QMONEY" ||
      tx.status !== "PENDING" ||
      metadata["provider"] !== "PIXPAY" ||
      metadata["flow"] !== "QMONEY" ||
      !tx.providerReference
    ) {
      res.status(409).json({ error: "InvalidTransactionState", message: "Cette transaction ne peut pas être confirmée avec QMoney." });
      return;
    }
    if (typeof metadata["qmoneyConfirmedAt"] === "string") {
      res.json({ success: true, pending: true, alreadyConfirmed: true });
      return;
    }

    await confirmQmoney(tx.providerReference, parsed.data.otp);
    await db.update(transactionsTable)
      .set({
        metadata: { ...metadata, qmoneyConfirmedAt: new Date().toISOString() },
        updatedAt: new Date(),
      })
      .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
    res.status(202).json({ success: true, pending: true });
  } catch (error) {
    req.log.error({ err: error, transactionId: parsed.data.transactionId }, "PixPay QMoney OTP confirmation failed");
    res.status(502).json({
      error: "ProviderError",
      message: error instanceof Error ? error.message : "La confirmation QMoney a échoué. Réessayez.",
    });
  }
});

router.post("/afribapay/otp", authMiddleware, transactionRateLimit, async (req: AuthRequest, res) => {
  const parsed = z.object({
    amount: z.number().positive(),
    country: z.string().length(2),
    operator: z.string().min(2).max(30),
    phone: z.string().min(6).max(32),
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "ValidationError", message: "Les informations nécessaires à l’envoi du code sont invalides." });
    return;
  }
  if (await getConfiguredProviderForRoute(
    parsed.data.country,
    parsed.data.operator,
    "DEPOSIT",
    req.userId,
  ) !== "AFRIBAPAY") {
    res.status(409).json({ error: "ServiceNotAvailable", message: "L’envoi d’un code n’est pas disponible pour cette route." });
    return;
  }
  if (!isAfribapayConfigured("DEPOSIT")) {
    res.status(503).json({ error: "ServiceNotAvailable", message: "Les dépôts ne sont pas disponibles pour le moment." });
    return;
  }
  const currency = CURRENCY_MAP[parsed.data.country.toUpperCase() as Country];
  if (!currency) {
    res.status(400).json({ error: "UnsupportedCountry", message: "Ce pays n’est pas pris en charge." });
    return;
  }
  try {
    const route = await getAfribapayRoute(
      parsed.data.country,
      parsed.data.operator,
      currency,
      "DEPOSIT",
    );
    if (!route?.supportsPayin || !route.otpRequired || route.otpMode !== "API") {
      res.status(400).json({ error: "UnsupportedAfribapayRoute", message: "Cette route n’accepte pas l’envoi de code Afribapay par API." });
      return;
    }
    await requestAfribapayWalletOtp({
      amount: parsed.data.amount,
      country: parsed.data.country,
      operator: parsed.data.operator,
      phoneNumber: parsed.data.phone,
      currency,
    });
    res.status(202).json({ success: true, sent: true, message: "Le code de paiement a été envoyé." });
  } catch (error) {
    const status = error instanceof AfribapayApiError && error.statusCode === 400 ? 400 : 502;
    req.log.warn(
      {
        userId: req.userId,
        country: parsed.data.country,
        operator: parsed.data.operator,
        statusCode: status,
        providerErrorDetails: getAfribapayProviderErrorDetails(error),
      },
      "Afribapay wallet OTP request failed",
    );
    res.status(status).json({
      error: "ProviderError",
      message: "Le code de paiement n’a pas pu être envoyé. Vérifiez le numéro et réessayez.",
    });
  }
});

// POST /transactions/deposit
router.post("/deposit", authMiddleware, transactionRateLimit, async (req: AuthRequest, res) => {
  const schema = z.object({
    amount: z.number().min(1),
    country: z.string().min(2),
    operator: z.string().min(2),
    phone: z.string().min(6).optional().default(""),
    feeBearer: z.enum(["SENDER", "RECIPIENT"]).default("SENDER"),
    omOtp: z.string().optional(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Invalid deposit parameters" });
    return;
  }

  const { amount, country, operator, phone, feeBearer, omOtp } = parse.data;
  const currency = CURRENCY_MAP[country as Country];

  const minimumAmount = await getTransactionMinimum(currency ?? "", "DEPOSIT");
  if (amount < minimumAmount) {
    res.status(400).json({
      error: "AmountTooLow",
      message: `Le montant minimum de dépôt est de ${minimumAmount.toLocaleString("fr-FR")} ${currency ?? ""}. Veuillez augmenter le montant.`,
    });
    return;
  }
  const reference = generateReference();
  const documentedFlow = getOperatorFlow(operator, country);

  try {
    if (!await isGlobalOperatorEnabled(country, operator)) {
      res.status(503).json({ error: "OperatorDisabled", message: "Cet opérateur est temporairement indisponible." });
      return;
    }
    let afribaCatalogRoute: Awaited<ReturnType<typeof getAfribapayRoute>>;
    try {
      afribaCatalogRoute = await getAfribapayRoute(country, operator, currency ?? "", "DEPOSIT");
    } catch (error) {
      req.log.error({ err: error, country, operator }, "Afribapay catalogue validation failed for deposit");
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
    const opBreakdown = await getUserOperatorFeeRate(req.userId!, country, operator, "DEPOSIT");
    const legacyRate = opBreakdown !== undefined ? undefined : await getUserFeeRate(req.userId!, country, operator, "DEPOSIT");
    const userRate = opBreakdown?.total ?? legacyRate;
    let feeBreakdown = userRate !== undefined
      ? calculateFeeWithRate(amount, country as Country, operator as Operator, "DEPOSIT", userRate)
      : calculateFee(amount, country as Country, operator as Operator, "DEPOSIT");
    const yookpayMarginAmount = Math.round(amount * (opBreakdown?.margin ?? await getDefaultMargin()));

    // ─── Provider selection ──────────────────────────────────────────────────
    const provider = await getConfiguredProviderForRoute(country, operator, "DEPOSIT", req.userId);
    const flow = provider === "PIXPAY" ? documentedFlow : "STANDARD";
    if (provider === "PIXPAY" && !isPixPayDocumentedRouteImplemented(country, operator, "DEPOSIT")) {
      res.status(503).json({
        error: "ProviderFlowNotImplemented",
        message: "Ce flux PixPay à deux étapes nécessite un endpoint de confirmation qui n’est pas encore documenté.",
      });
      return;
    }
    const isAccountPeHostedNigeria = provider === "ACCOUNTPE" && country.toUpperCase() === "NG";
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
        message: "MeSomb n’est pas configuré pour les dépôts.",
      });
      return;
    }
    if (provider === "AFRIBAPAY" && !isAfribapayConfigured("DEPOSIT")) {
      res.status(503).json({ error: "ServiceNotAvailable", message: "Les dépôts ne sont pas disponibles pour le moment." });
      return;
    }
    if (!isAccountPeHostedNigeria && phone.length < 6) {
      res.status(400).json({ error: "PhoneRequired", message: "Un numéro de téléphone valide est requis pour ce dépôt." });
      return;
    }
    const afribaRoute = provider === "AFRIBAPAY" ? afribaCatalogRoute : null;
    if (provider === "AFRIBAPAY" &&
        (!afribaRoute || !afribaRoute.supportsPayin || afribaRoute.taxRatePercent === null)) {
      res.status(503).json({ error: "ServiceNotAvailable", message: "L’opérateur est temporairement indisponible." });
      return;
    }
    if (provider === "AFRIBAPAY") {
      feeBreakdown = includeTaxInMerchantFee(feeBreakdown, "DEPOSIT", afribaRoute!.taxRatePercent!);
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
        message: "Un code OTP Orange Money est requis. Composez #144*82# pour l'obtenir.",
      });
      return;
    }

    // Check service availability in the selected provider's table
    const accountPeMethod = provider === "ACCOUNTPE"
      ? await getAccountPeMethod(country, operator).catch(() => null)
      : null;
    const serviceId = provider === "ACCOUNTPE"
      ? accountPeMethod?.payment_method ?? null
      : provider === "AFRIBAPAY"
      ? afribaRoute?.providerCode ?? null
      : provider === "PAYDUNYA"
      ? getPaydunyaChannel(country, operator, "DEPOSIT")
      : provider === "MESOMB"
      ? await getMeSombServiceForRoute(country, operator).catch(() => null)
      : provider === "PAWAPAY"
      ? await getPawaPayProviderCode(operator, currency, "DEPOSIT", country)
      : provider === "MAVIANCE"
      ? await getMavianceServiceId(operator, currency, "DEPOSIT", country)
      : await getPixPayServiceId(operator, currency, "DEPOSIT", country);

    if (serviceId === null) {
      req.log.warn(
        { country, operator, provider, transactionType: "DEPOSIT" },
        "Deposit route has no service mapping",
      );
      res.status(503).json({
        error: "ServiceNotAvailable",
        message: `Le dépôt via ${OPERATOR_LABELS[operator] ?? operator} (${currency}) n'est pas encore disponible. Contactez le support YookPay.`,
      });
      return;
    }
    // ─────────────────────────────────────────────────────────────────────────

    // ─── Fee semantics based on feeBearer ───────────────────────────────────
    // SENDER pays   → user enters NET (wallet credit). Phone is charged net+fee.
    // RECIPIENT pays → user enters GROSS (phone charge). Wallet credits gross-fee.
    const feeAmt = feeBreakdown.feeAmount;
    const providerAmount  = feeBearer === "SENDER" ? amount + feeAmt : amount;
    const walletNetAmount = feeBearer === "SENDER" ? amount          : Math.max(amount - feeAmt, 0);
    // ─────────────────────────────────────────────────────────────────────────

    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
        userId: req.userId!,
        type: "DEPOSIT",
        status: "PENDING",
        amount: amount.toString(),
        fee: feeAmt.toString(),
        netAmount: walletNetAmount.toString(),
        currency,
        country,
        operator,
        phone: phone || null,
        reference,
        feeRate: feeBreakdown.feeRate.toString(),
        yookpayMargin: yookpayMarginAmount.toString(),
        metadata: { initiatedAt: new Date().toISOString(), feeBearer, flow, providerAmount, provider },
      });

    await createAdminNotification(
      "DEPOSIT",
      "Nouvelle demande de dépôt",
      `Compte #${req.userId} · ${amount} ${currency} · ${OPERATOR_LABELS[operator] ?? operator} (${country}) · réf ${reference}.`,
      tx.id,
    );

    req.log.info(
      { txId: tx.id, reference, userId: req.userId, amount, providerAmount, walletNetAmount, currency, operator, country, flow, feeBearer, provider },
      `Deposit transaction created — calling ${provider}`
    );

    if (provider === "AFRIBAPAY" && afribaRoute) {
      let afribapayMetadata: Record<string, unknown> = {
        ...(tx.metadata as Record<string, unknown>),
        provider: "AFRIBAPAY",
        afribapayOrderId: reference,
        afribapayOperatorCode: afribaRoute.providerCode,
        afribapayInitiatedAt: new Date().toISOString(),
      };
      await db.update(transactionsTable)
        .set({ metadata: afribapayMetadata, updatedAt: new Date() })
        .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));

      let result: AfribapayTransaction | null = null;
      try {
        result = await createAfribapayPayin({
          country,
          operator,
          currency,
          phoneNumber: phone,
          amount: providerAmount,
          orderId: reference,
          referenceId: reference,
          otpCode: omOtp || undefined,
        });
      } catch (error) {
        afribapayMetadata = afribapaySubmissionFailureMetadata(afribapayMetadata, error);
        await db.update(transactionsTable)
          .set({ metadata: afribapayMetadata, updatedAt: new Date() })
          .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        req.log.warn(
          {
            txId: tx.id,
            statusCode: error instanceof AfribapayApiError ? error.statusCode : null,
            requestId: error instanceof AfribapayApiError ? error.requestId : undefined,
          },
          "Afribapay pay-in request outcome is being reconciled",
        );
        try {
          result = await getAfribapayTransactionStatus({ orderId: reference });
        } catch (statusError) {
          afribapayMetadata = afribapayStatusLookupFailureMetadata(afribapayMetadata, statusError);
          await db.update(transactionsTable)
            .set({ metadata: afribapayMetadata, updatedAt: new Date() })
            .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
          // A timeout or HTTP error does not prove the payment failed.
        }
      }

      if (result) {
        try {
          await settleAfribapayResult({ ...tx, metadata: afribapayMetadata }, result);
        } catch (error) {
          req.log.error({ txId: tx.id, err: error }, "Afribapay pay-in result did not match the transaction");
          result = null;
        }
      }

      const [updatedTx] = await db.select().from(transactionsTable)
        .where(eq(transactionsTable.id, tx.id))
        .limit(1);
      const currentTx = updatedTx ?? tx;
      const externalPaymentUrl = result?.provider_link ?? result?.payment_link ?? undefined;
      res.status(currentTx.status === "PENDING" ? 202 : 200).json({
        success: true,
        pending: currentTx.status === "PENDING",
        transaction: formatTx(currentTx),
        ...(externalPaymentUrl ? { paymentLink: externalPaymentUrl } : {}),
        message: currentTx.status === "PENDING"
          ? "Demande envoyée. Le statut sera confirmé après traitement."
          : undefined,
      });
      return;
    }

    if (provider === "MESOMB") {
      try {
        const result = await createMeSombCollect({
          amount: providerAmount,
          currency,
          country,
          service: serviceId as MeSombService,
          phone,
          reference,
        });
        const providerTransaction = result.transaction;
        if (!providerTransaction && result.success === false) {
          await db.update(transactionsTable).set({
            status: "FAILED",
            metadata: {
              ...(tx.metadata as Record<string, unknown>),
              provider: "MESOMB",
              mesombStatus: String(result.status ?? "FAILED").toUpperCase(),
            },
            updatedAt: new Date(),
          }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
          res.status(422).json({
            error: "ProviderFailed",
            transaction: formatTx({ ...tx, status: "FAILED" }),
            provider: "MESOMB",
            pending: false,
            message: "MeSomb a refusé la demande de dépôt.",
          });
          return;
        }
        const metadata = {
          ...(tx.metadata as Record<string, unknown>),
          provider: "MESOMB",
          mesombStatus: String(providerTransaction?.status ?? result.status ?? "PENDING").toUpperCase(),
          mesombInitiatedAt: new Date().toISOString(),
        };
        await db.update(transactionsTable).set({
          providerReference: providerTransaction?.pk ?? tx.providerReference,
          metadata,
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));

        let settlement: Awaited<ReturnType<typeof settleMeSombTransaction>> | null = null;
        if (providerTransaction) {
          try {
            settlement = await settleMeSombTransaction(tx, {
              ...providerTransaction,
              status: providerTransaction.status ?? result.status,
            });
          } catch (error) {
            const failureCode = getMeSombSettlementFailureCode(error);
            const amountDiagnostic = getMeSombSettlementAmountDiagnostic(error);
            const amountDetails = amountDiagnostic ? ` ${amountDiagnostic}` : "";
            req.log.warn(
              {
                txId: tx.id,
                reference,
                failureCode,
                ...(amountDiagnostic ? { amountDiagnostic } : {}),
              },
              `MeSomb deposit response could not be verified ref=${getSafeMeSombLogReference(reference)} code=${failureCode}${amountDetails}; keeping transaction pending`,
            );
          }
        }
        const [currentTx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, tx.id))
          .limit(1);
        if (settlement?.state === "SETTLED" && settlement.status === "FAILED") {
          res.status(422).json({
            error: "ProviderFailed",
            message: "MeSomb n’a pas confirmé le dépôt.",
            transaction: formatTx(currentTx ?? tx),
            provider: "MESOMB",
            pending: false,
          });
          return;
        }
        res.status(settlement?.state === "SETTLED" ? 201 : 202).json({
          transaction: formatTx(currentTx ?? tx),
          feeBreakdown,
          feeBearer,
          provider: "MESOMB",
          pending: settlement?.state !== "SETTLED",
          message: settlement?.state === "SETTLED"
            ? "Dépôt confirmé par MeSomb."
            : "Validez le paiement sur votre téléphone. MeSomb confirmera le résultat.",
        });
      } catch (error) {
        const definitive = isMeSombDefinitiveFailure(error);
        const errorCode = error instanceof MeSombApiError ? error.code ?? "REQUEST_FAILED" : "REQUEST_FAILED";
        const providerDiagnostics = error instanceof MeSombApiError
          ? {
              ...(error.diagnosticCode ? { mesombDiagnosticCode: error.diagnosticCode } : {}),
              ...(error.requestId ? { mesombRequestId: error.requestId } : {}),
            }
          : {};
        await db.update(transactionsTable).set({
          ...(definitive ? { status: "FAILED" as const } : {}),
          metadata: {
            ...(tx.metadata as Record<string, unknown>),
            provider: "MESOMB",
            ...(definitive ? { mesombErrorCode: errorCode } : { mesombTransportErrorCode: errorCode }),
            ...providerDiagnostics,
          },
          updatedAt: new Date(),
        }).where(and(
          eq(transactionsTable.id, tx.id),
          eq(transactionsTable.status, "PENDING"),
        ));
        req.log.warn(
          { txId: tx.id, reference, errorCode, ...providerDiagnostics },
          "MeSomb deposit request did not return a verified result",
        );
        res.status(definitive ? 422 : 202).json({
          error: definitive ? "ProviderFailed" : undefined,
          transaction: formatTx(definitive ? { ...tx, status: "FAILED" } : tx),
          provider: "MESOMB",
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
        const result = await startPaydunyaDeposit(tx, { otp: omOtp });
        const [updatedTx] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1);
        res.status(result.state === "SETTLED" ? 201 : 202).json({
          transaction: formatTx(updatedTx ?? tx),
          feeBreakdown,
          feeBearer,
          provider: "PAYDUNYA",
          pending: result.state === "PENDING",
          flow: "SOFTPAY",
          message: result.message,
          actionLinks: result.actionLinks,
          ...(result.qrCodeDataUrl ? { qrCodeDataUrl: result.qrCodeDataUrl } : {}),
        });
      } catch (err) {
        const errorCode = err instanceof PaydunyaApiError ? err.responseCode ?? err.name : "REQUEST_FAILED";
        req.log.error({ txId: tx.id, reference, errorCode }, "PayDunya deposit request failed");
        res.status(err instanceof PaydunyaApiError ? err.status ?? 502 : 502).json({
          error: "ProviderError",
          message: err instanceof Error ? err.message : "La demande de dépôt PayDunya a échoué.",
        });
      }
      return;
    }

    if (provider === "ACCOUNTPE") {
      try {
        if (!accountPeMethod) {
          throw new AccountPeError("AccountPe ne propose pas cet opérateur dans ce pays.", 503, "SERVICE_NOT_AVAILABLE");
        }
        const [account] = await db
          .select({ name: usersTable.name, email: usersTable.email })
          .from(usersTable)
          .where(eq(usersTable.id, req.userId!))
          .limit(1);
        if (!account?.name) {
          throw new AccountPeError("Le profil du compte ne contient pas de nom complet.", 400, "CUSTOMER_NAME_REQUIRED");
        }
        const result = await createAccountPePaymentRequest({
          country_code: country,
          name: account.name,
          email: account.email,
          ...(isAccountPeHostedNigeria ? {} : { mobile: normalizeAccountPeMobile(phone, country, accountPeMethod) }),
          transaction_id: reference,
          amount: providerAmount,
          ...(isAccountPeHostedNigeria ? {} : { payment_method: accountPeMethod.payment_method }),
          description: `Dépôt YookPay ${reference}`,
          om_otp: omOtp,
        });
        const accountPeReference = result.data?.id ?? result.data?.swychr_reference;
        await db.update(transactionsTable).set({
          providerReference: accountPeReference == null ? null : String(accountPeReference),
          metadata: {
            ...(tx.metadata as object),
            provider: "ACCOUNTPE",
            accountPeTransactionId: result.data?.transaction_id ?? reference,
            accountPeStatus: result.data?.status ?? 0,
            accountPeCheckoutUrl: result.payment_link ?? null,
          },
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        res.status(201).json({
          transaction: formatTx(tx),
          feeBreakdown,
          feeBearer,
          provider: "ACCOUNTPE",
          pending: true,
          paymentLink: result.payment_link,
          message: result.message ?? "Confirmez le paiement sur votre téléphone.",
        });
        return;
      } catch (err) {
        const message = err instanceof AccountPeError
          ? err.message
          : "La demande de paiement AccountPe n’a pas pu être créée.";
        const accountPeStatus = err instanceof AccountPeError ? err.status ?? null : null;
        const accountPeErrorCode = err instanceof AccountPeError ? err.code ?? null : "UNEXPECTED_ERROR";
        await db.update(transactionsTable).set({
          status: "FAILED",
          metadata: {
            ...(tx.metadata as object),
            provider: "ACCOUNTPE",
            accountPeError: message,
            accountPeStatus,
            accountPeErrorCode,
          },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx.id));
        req.log.error(
          { err, txId: tx.id, reference, accountPeStatus, accountPeErrorCode },
          "AccountPe deposit request failed",
        );
        res.status(err instanceof AccountPeError && err.status === 503 ? 503 : 502).json({
          error: "ProviderError",
          message,
        });
        return;
      }
    }

    if (provider === "PAWAPAY") {
      const pawaId = randomUUID();
      await db.update(transactionsTable).set({ providerReference: pawaId, metadata: { ...(tx.metadata as object), provider: "PAWAPAY", pawaInitiatedAt: new Date().toISOString() }, updatedAt: new Date() }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
      try {
        const result = await pawaDeposit({ amount: providerAmount, currency, phone: normalizePawaPayPhone(phone, country), provider: String(serviceId), depositId: pawaId });
        const state = pawaResultStatus(result); const final = state.status.toUpperCase() === "REJECTED" ? "FAILED" : pawaFinalStatus(state.status);
        await db.update(transactionsTable).set({ providerReference: state.depositId ?? pawaId, metadata: { ...(tx.metadata as object), provider: "PAWAPAY", pawaStatus: state.status, pawaFailureCode: state.failureReason?.failureCode }, updatedAt: new Date() }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        if (final) await settleProviderTransaction(tx.id, final);
        if (final === "FAILED") { res.status(422).json({ error: "ProviderFailed", message: state.failureReason?.failureMessage ?? "Dépôt refusé" }); return; }
        res.status(201).json({ transaction: formatTx(tx), feeBreakdown, feeBearer, provider: "PAWAPAY", pending: true, message: "Validez le paiement Mobile Money sur votre téléphone." }); return;
      } catch (err) { await db.update(transactionsTable).set({ metadata: { ...(tx.metadata as object), pawaTransportError: err instanceof Error ? err.message : "pawaPay unavailable" }, updatedAt: new Date() }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING"))); res.status(202).json({ transaction: formatTx(tx), provider: "PAWAPAY", pending: true, message: "Demande en cours de réconciliation." }); return; }
    }
    // ─── Maviance deposit ───────────────────────────────────────────────────
    if (provider === "MAVIANCE") {
      const mavPhone = normalizeMaviancePhone(phone, country);
      let mavResult: Awaited<ReturnType<typeof mavInitDeposit>>;
      try {
        mavResult = await mavInitDeposit({
          serviceId: serviceId as number,
          amount: providerAmount,
          currency,
          phone: mavPhone,
           serviceNumber: getMavianceServiceNumber(country, operator, phone),
          trid: reference,
        });
      } catch (mavErr) {
        await db.update(transactionsTable).set({
          status: "FAILED",
          metadata: {
            initiatedAt: new Date().toISOString(),
            feeBearer, flow, providerAmount, provider: "MAVIANCE",
            providerError: mavErr instanceof Error ? mavErr.message : String(mavErr),
          },
          updatedAt: new Date(),
        }).where(eq(transactionsTable.id, tx.id));
        req.log.error({ err: mavErr, txId: tx.id }, "Maviance deposit call failed");
        const msg = mavErr instanceof Error ? mavErr.message : "Dépôt Maviance échoué";
        res.status(502).json({ error: "ProviderError", message: msg });
        return;
      }

      const isImmediatelyFailed = isMavianceFailed(mavResult.collect.status);
      const mavInitiatedAt = new Date().toISOString();

      await db.update(transactionsTable).set({
        providerReference: mavResult.payToken,
        status: isImmediatelyFailed ? "FAILED" : "PENDING",
        metadata: {
          initiatedAt: mavInitiatedAt,
          mavInitiatedAt,
          feeBearer, flow, providerAmount, provider: "MAVIANCE",
          mavPayToken: mavResult.payToken,
          mavQuoteId: mavResult.quote.quoteId,
          mavCollectStatus: mavResult.collect.status,
          mavErrorCode: mavResult.collect.errorCode,
          mavMessage: mavResult.collect.message,
          mavQuoteFees: mavResult.quote.fees,
        },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx.id));

      if (isImmediatelyFailed) {
        req.log.warn({ txId: tx.id, payToken: mavResult.payToken, status: mavResult.collect.status }, "Maviance deposit immediately FAILED");
        res.status(422).json({
          error: "ProviderFailed",
          message: `Le dépôt a été refusé par l'opérateur. Vérifiez votre numéro de téléphone et réessayez.`,
        });
        return;
      }

      req.log.info({ txId: tx.id, payToken: mavResult.payToken, status: mavResult.collect.status }, "Maviance deposit initiated — awaiting IPN/verify");
      res.status(201).json({
        transaction: formatTx(tx),
        feeBreakdown, feeBearer, flow,
        provider: "MAVIANCE",
        status: mavResult.collect.status,
        message: "Validez le paiement Mobile Money sur votre téléphone.",
        pending: true,
      });
      return;
    }

    // ─── PixPay deposit (default) ────────────────────────────────────────────
    const pixParams: PixPayCallParams = {
      currency,
      serviceId: serviceId as number,
      amount: providerAmount,
      phone: preservePixPayPhone(phone),
      customData: reference,
      omOtp,
    };

    if (flow === "WAVE") {
      const waveBusinessNameId = await getPlatformConfig("WAVE_BUSINESS_NAME_ID");
      const waveRedirectUrl = await getPlatformConfig("WAVE_REDIRECT_URL");
      const waveRedirectErrorUrl = await getPlatformConfig("WAVE_REDIRECT_ERROR_URL");
      if (waveBusinessNameId) {
        pixParams.businessNameId = waveBusinessNameId;
        pixParams.redirectUrl = waveRedirectUrl ?? "";
        pixParams.redirectErrorUrl = waveRedirectErrorUrl ?? "";
      }
    }

    let pixResult: Awaited<ReturnType<typeof callPixPayAirtime>>;
    try {
      pixResult = await callPixPayAirtime(pixParams);
    } catch (providerError) {
      const manualMetadata = await markManualBalanceWithdrawal(
        tx.id,
        "PIXPAY",
        reference,
        (tx.metadata as Record<string, unknown> | null) ?? {},
        providerError,
      );
      if (manualMetadata) {
        const [manualTx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, tx.id))
          .limit(1);
        res.status(202).json({
          transaction: formatTx(manualTx ?? tx),
          pending: true,
          message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
        });
        return;
      }
      throw providerError;
    }

    const isPixFailed = ["FAILED", "REJECTED"].includes(pixResult.state.toUpperCase());

    await db
      .update(transactionsTable)
      .set({
        providerReference: pixResult.pixTransactionId || null,
        status: isPixFailed ? "FAILED" : "PENDING",
        metadata: {
          initiatedAt: new Date().toISOString(),
          feeBearer, flow,
          provider: "PIXPAY",
          pixState: pixResult.state,
          pixMessage: pixResult.message,
          smsLink: pixResult.smsLink,
        },
        updatedAt: new Date(),
      })
      .where(eq(transactionsTable.id, tx.id));

    if (isPixFailed) {
      req.log.warn(
        { txId: tx.id, pixId: pixResult.pixTransactionId, pixState: pixResult.state, pixMessage: pixResult.message, serviceId, currency, operator, country },
        "PixPay deposit immediately FAILED"
      );
      res.status(422).json({
        error: "PixPayFailed",
        message: pixResult.message
          ? `Le dépôt a été refusé : ${pixResult.message}. Vérifiez votre numéro de téléphone et réessayez.`
          : "Le dépôt a été refusé par l'opérateur. Le service peut être temporairement indisponible ou votre numéro de téléphone est invalide.",
      });
      return;
    }

    req.log.info({ txId: tx.id, pixId: pixResult.pixTransactionId, pixState: pixResult.state }, "PixPay deposit initiated — awaiting IPN");

    res.status(201).json({
      transaction: formatTx(tx),
      feeBreakdown,
      feeBearer,
      flow,
      provider: "PIXPAY",
      pixState: pixResult.state,
      smsLink: pixResult.smsLink,
      message: pixResult.message,
      pending: true,
    });
  } catch (err) {
    req.log.error({ err, reference }, "Deposit error");
    const msg = err instanceof Error ? err.message : "Dépôt échoué";
    res.status(500).json({ error: "InternalError", message: msg });
  }
});

// POST /transactions/withdraw
router.post("/withdraw", authMiddleware, requireVerification("kyc"), transactionRateLimit, async (req: AuthRequest, res) => {
  const schema = z.object({
    amount: z.number().min(1),
    currency: z.string().min(3),
    country: z.string().min(2),
    phone: z.string().min(6),
    operator: z.string().min(2),
    beneficiaryName: z.string().trim().min(2).max(120).optional(),
    bankCode: z.string().trim().max(20).optional(),
    accountNumber: z.string().trim().max(32).optional(),
    feeBearer: z.enum(["SENDER", "RECIPIENT"]).default("SENDER"),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Invalid withdrawal parameters" });
    return;
  }

  const { amount, currency, country, phone, operator, beneficiaryName, bankCode, accountNumber, feeBearer } = parse.data;

  const minimumAmount = await getTransactionMinimum(currency, "WITHDRAWAL");
  if (amount < minimumAmount) {
    res.status(400).json({
      error: "AmountTooLow",
      message: `Le montant minimum de retrait est de ${minimumAmount.toLocaleString("fr-FR")} ${currency}. Veuillez augmenter le montant.`,
    });
    return;
  }

  const reference = generateReference();

  try {
    if (!await isGlobalOperatorEnabled(country, operator)) {
      res.status(503).json({ error: "OperatorDisabled", message: "Cet opérateur est temporairement indisponible." });
      return;
    }
    let afribaCatalogRoute: Awaited<ReturnType<typeof getAfribapayRoute>>;
    try {
      afribaCatalogRoute = await getAfribapayRoute(country, operator, currency, "WITHDRAWAL");
    } catch (error) {
      req.log.error({ err: error, country, operator }, "Afribapay catalogue validation failed for withdrawal");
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
    const wallet = await getOrCreateWallet(req.userId!, currency, country);

    const balance = wallet ? parseFloat(wallet.balance) : 0;

    if (!wallet || balance < amount) {
      res.status(400).json({
        error: "InsufficientFunds",
        message: `Solde du portefeuille ${currency} insuffisant (solde actuel : ${balance.toLocaleString("fr-FR")} ${currency})`,
      });
      return;
    }

    let feeBreakdown;
    let yookpayMarginAmount = 0;
    try {
      const opBreakdown = await getUserOperatorFeeRate(req.userId!, country, operator, "WITHDRAWAL");
      const legacyRate = opBreakdown !== undefined ? undefined : await getUserFeeRate(req.userId!, country, operator, "WITHDRAWAL");
      const userRate = opBreakdown?.total ?? legacyRate;
      feeBreakdown = userRate !== undefined
        ? calculateFeeWithRate(amount, country as Country, operator as Operator, "WITHDRAWAL", userRate)
        : calculateFee(amount, country as Country, operator as Operator, "WITHDRAWAL");
      yookpayMarginAmount = Math.round(amount * (opBreakdown?.margin ?? await getDefaultMargin()));
    } catch {
      res.status(400).json({ error: "BadRequest", message: "Impossible de calculer les frais pour cet opérateur." });
      return;
    }

    // ─── Fee semantics based on feeBearer ───────────────────────────────────
    // SENDER pays   → user enters NET (phone receives). Wallet debited net+fee.
    // RECIPIENT pays → user enters GROSS (wallet debit). Phone receives gross-fee.
    let wdFeeAmt = feeBreakdown.feeAmount;
    let walletDebit  = feeBearer === "SENDER" ? amount + wdFeeAmt : amount;
    let pixPayAmount = feeBearer === "SENDER" ? amount             : Math.max(amount - wdFeeAmt, 0);
    let phoneNetAmount = pixPayAmount; // what phone actually receives
    // ─────────────────────────────────────────────────────────────────────────

    if (balance < walletDebit) {
      res.status(400).json({
        error: "InsufficientFunds",
        message: `Solde du portefeuille ${currency} insuffisant pour couvrir le montant${feeBearer === "SENDER" ? " et les frais" : ""} (nécessaire : ${walletDebit.toLocaleString("fr-FR")} ${currency}, disponible : ${balance.toLocaleString("fr-FR")} ${currency})`,
      });
      return;
    }

    const documentedFlow = getOperatorFlow(operator, country);

    // ─── Provider selection ──────────────────────────────────────────────────
    const provider = await getConfiguredProviderForRoute(country, operator, "WITHDRAWAL", req.userId);
    const flow = provider === "PIXPAY" ? documentedFlow : "STANDARD";
    if (provider === "PIXPAY" && !isPixPayDocumentedRouteImplemented(country, operator, "WITHDRAWAL")) {
      res.status(503).json({
        error: "ProviderFlowNotImplemented",
        message: "Ce flux PixPay à deux étapes nécessite un endpoint de confirmation qui n’est pas encore documenté.",
      });
      return;
    }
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
        message: "AccountPe Payout requiert la clé API et le hash du webhook de retrait.",
      });
      return;
    }
    if (provider === "MESOMB" && !isMeSombConfigured()) {
      res.status(503).json({
        error: "ProviderNotConfigured",
        message: "MeSomb n’est pas configuré pour les retraits.",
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
    if (provider === "AFRIBAPAY") {
      feeBreakdown = includeTaxInMerchantFee(feeBreakdown, "WITHDRAWAL", afribaRoute!.taxRatePercent!);
      wdFeeAmt = feeBreakdown.feeAmount;
      walletDebit = feeBearer === "SENDER" ? amount + wdFeeAmt : amount;
      pixPayAmount = feeBearer === "SENDER" ? amount : Math.max(amount - wdFeeAmt, 0);
      phoneNetAmount = pixPayAmount;
      if (balance < walletDebit) {
        res.status(400).json({
          error: "InsufficientFunds",
          message: `Solde du portefeuille ${currency} insuffisant pour couvrir le montant${feeBearer === "SENDER" ? " et les frais" : ""} (nécessaire : ${walletDebit.toLocaleString("fr-FR")} ${currency}, disponible : ${balance.toLocaleString("fr-FR")} ${currency})`,
        });
        return;
      }
    }
    const accountPeMethod = provider === "ACCOUNTPE"
      ? await getAccountPeMethod(country, operator).catch(() => null)
      : null;
    const isAccountPeNigeriaBank = provider === "ACCOUNTPE" &&
      country.toUpperCase() === "NG" &&
      operator.toUpperCase() === "BANK_TRANSFER";
    const serviceId = provider === "ACCOUNTPE"
      ? accountPeMethod?.payment_method ?? null
      : provider === "AFRIBAPAY"
      ? afribaRoute?.providerCode ?? null
      : provider === "PAYDUNYA"
      ? getPaydunyaChannel(country, operator, "WITHDRAWAL")
      : provider === "MESOMB"
      ? await getMeSombServiceForRoute(country, operator).catch(() => null)
      : provider === "PAWAPAY"
      ? await getPawaPayProviderCode(operator, currency, "WITHDRAWAL", country)
      : provider === "MAVIANCE"
      ? await getMavianceServiceId(operator, currency, "WITHDRAWAL", country)
      : await getPixPayServiceId(operator, currency, "WITHDRAWAL", country);

    if (provider === "ACCOUNTPE" && !beneficiaryName) {
      res.status(400).json({ error: "BeneficiaryRequired", message: "Le nom complet du bénéficiaire est requis pour ce retrait." });
      return;
    }
    if (isAccountPeNigeriaBank && (!bankCode || !accountNumber)) {
      res.status(400).json({
        error: "BankDetailsRequired",
        message: "Sélectionnez une banque nigériane et saisissez le numéro du compte bénéficiaire.",
      });
      return;
    }
    if (serviceId === null) {
      res.status(503).json({
        error: "ServiceNotAvailable",
        message: `Le retrait via ${OPERATOR_LABELS[operator] ?? operator} (${currency}) n'est pas encore disponible. Contactez le support YookPay.`,
      });
      return;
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
    let paydunyaAccountAlias: string | null = null;
    if (provider === "PAYDUNYA") {
      if (!Number.isInteger(amount) || !Number.isInteger(phoneNetAmount)) {
        res.status(400).json({
          error: "InvalidAmount",
          message: "PayDunya exige un montant entier dans la devise de la route de retrait. Ajustez le montant ou le mode de frais.",
        });
        return;
      }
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
    // ─────────────────────────────────────────────────────────────────────────

    // Deduct wallet BEFORE calling provider (IPN/expiry will refund on FAILED)
    const newBalance = parseFloat(wallet.balance) - walletDebit;
    if (provider !== "PAWAPAY" && provider !== "ACCOUNTPE" && provider !== "PAYDUNYA" && provider !== "MESOMB" && provider !== "AFRIBAPAY") await db
      .update(walletsTable)
      .set({ balance: Math.max(newBalance, 0).toFixed(2), updatedAt: new Date() })
      .where(eq(walletsTable.id, wallet.id));

    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
        userId: req.userId!,
        type: "WITHDRAWAL",
        status: "PENDING",
        amount: amount.toString(),
        fee: wdFeeAmt.toString(),
        netAmount: phoneNetAmount.toString(),
        currency,
        country,
        operator,
        phone,
        reference,
        feeRate: feeBreakdown.feeRate.toString(),
        yookpayMargin: yookpayMarginAmount.toString(),
        metadata: {
          initiatedAt: new Date().toISOString(),
          feeBearer,
          flow,
          walletDebit,
          providerAmount: pixPayAmount,
          provider,
          ...(beneficiaryName ? { beneficiaryName } : {}),
        },
      });
    if (provider === "PAWAPAY" || provider === "ACCOUNTPE" || provider === "PAYDUNYA" || provider === "MESOMB" || provider === "AFRIBAPAY") {
      try {
        await reserveWithdrawal(tx.id, wallet.id, walletDebit);
      } catch {
        await db.update(transactionsTable)
          .set({ status: "FAILED", updatedAt: new Date() })
          .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        res.status(400).json({ error: "InsufficientFunds", message: "Solde insuffisant ou modifié simultanément." });
        return;
      }
    }

    await createAdminNotification(
      "WITHDRAWAL",
      "Nouvelle demande de retrait",
      `Compte #${req.userId} · ${amount} ${currency} · ${OPERATOR_LABELS[operator] ?? operator} (${country}) · réf ${reference}.`,
      tx.id,
    );

    req.log.info(
      { txId: tx.id, reference, userId: req.userId, amount, providerAmount: pixPayAmount, walletDebit, currency, operator, flow, feeBearer, provider },
      `Withdrawal transaction created — wallet reserved — calling ${provider}`
    );

    if (provider === "AFRIBAPAY" && afribaRoute) {
      let afribapayMetadata: Record<string, unknown> = {
        ...(tx.metadata as Record<string, unknown>),
        provider: "AFRIBAPAY",
        afribapayOrderId: reference,
        afribapayOperatorCode: afribaRoute.providerCode,
        afribapayInitiatedAt: new Date().toISOString(),
      };
      await db.update(transactionsTable)
        .set({ metadata: afribapayMetadata, updatedAt: new Date() })
        .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));

      let result: AfribapayTransaction | null = null;
      try {
        result = await createAfribapayPayout({
          country,
          operator,
          currency,
          phoneNumber: phone,
          amount: phoneNetAmount,
          orderId: reference,
          referenceId: reference,
        });
        afribapayMetadata = {
          ...afribapayMetadata,
          afribapaySubmissionStatus: "RESPONSE_RECEIVED",
        };
      } catch (error) {
        const submissionError = error instanceof AfribapayApiError ? error : null;
        afribapayMetadata = afribapaySubmissionFailureMetadata(afribapayMetadata, error);
        await db.update(transactionsTable)
          .set({ metadata: afribapayMetadata, updatedAt: new Date() })
          .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        const manualMetadata = await markManualBalanceWithdrawal(
          tx.id,
          "AFRIBAPAY",
          reference,
          afribapayMetadata,
          error,
        );
        if (manualMetadata) {
          const [manualTx] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          res.status(202).json({
            success: true,
            pending: true,
            transaction: formatTx(manualTx ?? tx),
            message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
          });
          return;
        }
        req.log.warn(
          {
            txId: tx.id,
            statusCode: submissionError?.statusCode ?? null,
            requestId: submissionError?.requestId,
          },
          "Afribapay payout request outcome is being reconciled",
        );
        try {
          result = await getAfribapayTransactionStatus({ orderId: reference });
          afribapayMetadata = {
            ...afribapayMetadata,
            afribapayStatusLookupStatus: "RESPONSE_RECEIVED",
            afribapayStatusCheckAttemptedAt: new Date().toISOString(),
          };
        } catch (statusError) {
          afribapayMetadata = afribapayStatusLookupFailureMetadata(afribapayMetadata, statusError);
          await db.update(transactionsTable)
            .set({ metadata: afribapayMetadata, updatedAt: new Date() })
            .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
          // Keep the reserved withdrawal pending until Afribapay confirms its status.
        }
      }

      if (result?.status === "FAILED") {
        const manualMetadata = await markManualBalanceWithdrawal(
          tx.id,
          "AFRIBAPAY",
          reference,
          afribapayMetadata,
          result,
          result.transaction_id ?? null,
        );
        if (manualMetadata) result = null;
        else if (result) {
          afribapayMetadata = {
            ...afribapayMetadata,
            afribapayStatus: result.status,
          };
        }
      }

      if (result) {
        try {
          await db.update(transactionsTable)
            .set({ metadata: afribapayMetadata, updatedAt: new Date() })
            .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
          await settleAfribapayResult({ ...tx, metadata: afribapayMetadata }, result);
        } catch (error) {
          req.log.error({ txId: tx.id, err: error }, "Afribapay payout result did not match the transaction");
          result = null;
        }
      }

      const [updatedTx] = await db.select().from(transactionsTable)
        .where(eq(transactionsTable.id, tx.id))
        .limit(1);
      const currentTx = updatedTx ?? tx;
      res.status(currentTx.status === "PENDING" ? 202 : 200).json({
        success: true,
        pending: currentTx.status === "PENDING",
        transaction: formatTx(currentTx),
        message: currentTx.status === "PENDING"
          ? "Demande envoyée. Le statut sera confirmé après traitement."
          : undefined,
      });
      return;
    }

    if (provider === "MESOMB") {
      const initialMetadata = {
        ...(tx.metadata as Record<string, unknown>),
        provider: "MESOMB",
        mesombInitiatedAt: new Date().toISOString(),
      };
      await db.update(transactionsTable).set({
        metadata: initialMetadata,
        updatedAt: new Date(),
      }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
      try {
        const result = await createMeSombPayout({
          amount: phoneNetAmount,
          currency,
          country,
          service: serviceId as MeSombService,
          phone,
          reference,
          customerName: beneficiaryName,
        });
        const providerTransaction = result.transaction;
        const manualMetadata = await markManualBalanceWithdrawal(
          tx.id,
          "MESOMB",
          reference,
          initialMetadata,
          result,
          providerTransaction?.pk ?? null,
        );
        if (manualMetadata) {
          const [manualTx] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          res.status(202).json({
            transaction: formatTx(manualTx ?? tx),
            pending: true,
            message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
          });
          return;
        }
        if (!providerTransaction && result.success === false) {
          await settleProviderTransaction(tx.id, "FAILED");
          res.status(422).json({
            error: "ProviderFailed",
            message: "MeSomb a refusé le retrait. Le montant réservé a été recrédité.",
          });
          return;
        }
        const metadata = {
          ...initialMetadata,
          mesombStatus: String(providerTransaction?.status ?? result.status ?? "PENDING").toUpperCase(),
        };
        await db.update(transactionsTable).set({
          providerReference: providerTransaction?.pk ?? tx.providerReference,
          metadata,
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));

        let settlement: Awaited<ReturnType<typeof settleMeSombTransaction>> | null = null;
        if (providerTransaction) {
          try {
            settlement = await settleMeSombTransaction(tx, {
              ...providerTransaction,
              status: providerTransaction.status ?? result.status,
            });
          } catch {
            req.log.warn({ txId: tx.id, reference }, "MeSomb payout response could not be verified; keeping wallet reservation");
          }
        }
        const [currentTx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, tx.id))
          .limit(1);
        if (settlement?.state === "SETTLED" && settlement.status === "FAILED") {
          res.status(422).json({
            error: "ProviderFailed",
            message: "MeSomb a refusé le retrait. Le montant réservé a été recrédité.",
          });
          return;
        }
        res.status(settlement?.state === "SETTLED" ? 201 : 202).json({
          transaction: formatTx(currentTx ?? tx),
          feeBreakdown,
          feeBearer,
          provider: "MESOMB",
          pending: settlement?.state !== "SETTLED",
          message: settlement?.state === "SETTLED"
            ? "Retrait MeSomb confirmé."
            : "Retrait en cours de traitement. Le solde reste réservé jusqu’à confirmation de MeSomb.",
        });
      } catch (error) {
        const definitive = isMeSombDefinitiveFailure(error);
        const errorCode = error instanceof MeSombApiError ? error.code ?? "REQUEST_FAILED" : "REQUEST_FAILED";
        const providerDiagnostics = error instanceof MeSombApiError
          ? {
              ...(error.diagnosticCode ? { mesombDiagnosticCode: error.diagnosticCode } : {}),
              ...(error.requestId ? { mesombRequestId: error.requestId } : {}),
            }
          : {};
        const manualMetadata = await markManualBalanceWithdrawal(
          tx.id,
          "MESOMB",
          reference,
          { ...initialMetadata, ...providerDiagnostics },
          error,
        );
        if (manualMetadata) {
          const [manualTx] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          res.status(202).json({
            transaction: formatTx(manualTx ?? tx),
            pending: true,
            message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
          });
          return;
        }
        await db.update(transactionsTable).set({
          metadata: {
            ...initialMetadata,
            ...(definitive ? { mesombErrorCode: errorCode } : { mesombTransportErrorCode: errorCode }),
            ...providerDiagnostics,
          },
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        if (definitive) {
          await settleProviderTransaction(tx.id, "FAILED");
          res.status(422).json({
            error: "ProviderFailed",
            message: "MeSomb a refusé le retrait. Le montant réservé a été recrédité.",
          });
          return;
        }
        req.log.warn(
          { txId: tx.id, reference, errorCode, ...providerDiagnostics },
          "MeSomb payout response is uncertain; wallet reservation remains",
        );
        res.status(202).json({
          transaction: formatTx(tx),
          provider: "MESOMB",
          pending: true,
          message: "Retrait en cours de vérification. Le solde reste réservé jusqu’à confirmation de MeSomb.",
        });
      }
      return;
    }

    if (provider === "PAWAPAY") {
      const pawaId = randomUUID();
      await db.update(transactionsTable).set({ providerReference: pawaId, metadata: { ...(tx.metadata as object), provider: "PAWAPAY", pawaInitiatedAt: new Date().toISOString() }, updatedAt: new Date() }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
      try {
        const result = await pawaPayout({ amount: pixPayAmount, currency, phone: normalizePawaPayPhone(phone, country), provider: String(serviceId), payoutId: pawaId });
        const state = pawaResultStatus(result); const final = state.status.toUpperCase() === "REJECTED" ? "FAILED" : pawaFinalStatus(state.status);
        const pawaMetadata = { ...(tx.metadata as object), provider: "PAWAPAY", pawaStatus: state.status, pawaFailureCode: state.failureReason?.failureCode };
        const providerReference = state.payoutId ?? pawaId;
        const manualMetadata = final === "FAILED"
          ? await markManualBalanceWithdrawal(tx.id, "PAWAPAY", reference, pawaMetadata, state.failureReason ?? result, providerReference)
          : null;
        await db.update(transactionsTable).set({
          providerReference,
          metadata: manualMetadata ?? pawaMetadata,
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        if (manualMetadata) {
          const [manualTx] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1);
          res.status(202).json({
            transaction: formatTx(manualTx ?? tx),
            pending: true,
            message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
          });
          return;
        }
        if (final) await settleProviderTransaction(tx.id, final);
        if (final === "FAILED") { res.status(422).json({ error: "ProviderFailed", message: state.failureReason?.failureMessage ?? "Retrait refusé" }); return; }
        res.status(201).json({ transaction: formatTx(tx), feeBreakdown, feeBearer, provider: "PAWAPAY", pending: true, message: "Retrait en cours." }); return;
      } catch (err) {
        const pawaMetadata = { ...(tx.metadata as object), provider: "PAWAPAY", pawaTransportError: err instanceof Error ? err.message : "pawaPay unavailable" };
        const manualMetadata = await markManualBalanceWithdrawal(tx.id, "PAWAPAY", reference, pawaMetadata, err);
        await db.update(transactionsTable).set({
          metadata: manualMetadata ?? pawaMetadata,
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        if (manualMetadata) {
          const [manualTx] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1);
          res.status(202).json({
            transaction: formatTx(manualTx ?? tx),
            pending: true,
            message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
          });
          return;
        }
        res.status(202).json({ transaction: formatTx(tx), provider: "PAWAPAY", pending: true, message: "Retrait en cours de réconciliation." });
        return;
      }
    }
    if (provider === "ACCOUNTPE" && accountPeMethod) {
      const initialMetadata = {
        ...(tx.metadata as Record<string, unknown>),
        provider: "ACCOUNTPE",
        accountPePayoutType: "TRANSFER",
      };
      await db.update(transactionsTable)
        .set({ providerReference: reference, metadata: initialMetadata, updatedAt: new Date() })
        .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
      try {
        const result = await createAccountPePayout({
          country_code: country,
          beneficiary_name: beneficiaryName!,
          mobile_no: accountPeMobile!,
          amount: phoneNetAmount,
          transaction_id: reference,
          payment_method: accountPeMethod.payment_method,
          type: isAccountPeNigeriaBank ? "CASHOUT" : "TRANSFER",
          ...(isAccountPeNigeriaBank ? { bank_code: bankCode, account_number: accountNumber } : {}),
          ...(phone ? { remarks: `Retrait YookPay ${reference}` } : {}),
        });
        const providerStatus = String(result.data?.status ?? "PENDING").toUpperCase();
        const providerReference = String(result.data?.id ?? result.data?.transaction_id ?? reference);
        const metadata = { ...initialMetadata, accountPePayoutStatus: providerStatus };
        await db.update(transactionsTable)
          .set({ providerReference, metadata, updatedAt: new Date() })
          .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        const manualMetadata = await markManualBalanceWithdrawal(
          tx.id,
          "ACCOUNTPE",
          reference,
          metadata,
          result,
          providerReference,
        );
        if (manualMetadata) {
          const [manualTx] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          res.status(202).json({
            transaction: formatTx(manualTx ?? tx),
            pending: true,
            message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
          });
          return;
        }
        const finalStatus = accountPePayoutFinalStatus(result);
        if (finalStatus) {
          await settleProviderTransaction(tx.id, finalStatus);
          if (finalStatus === "FAILED") {
            res.status(422).json({ error: "ProviderFailed", message: "AccountPe a refusé le retrait." });
            return;
          }
        }
        const [finalTx] = finalStatus
          ? await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1)
          : [];
        res.status(201).json({
          transaction: formatTx(finalTx ?? tx),
          feeBreakdown,
          feeBearer,
          provider: "ACCOUNTPE",
          pending: !finalStatus,
          message: finalStatus ? "Retrait effectué." : "Retrait Mobile Money en cours de traitement.",
        });
        return;
      } catch (accountPeErr) {
        const isDefinitiveRejection =
          accountPeErr instanceof AccountPeError &&
          typeof accountPeErr.status === "number" &&
          accountPeErr.status >= 400 &&
          accountPeErr.status < 500 &&
          ![408, 425, 429].includes(accountPeErr.status);
        const errorMessage = accountPeErr instanceof Error ? accountPeErr.message : "Erreur AccountPe";
        const manualMetadata = await markManualBalanceWithdrawal(
          tx.id,
          "ACCOUNTPE",
          reference,
          initialMetadata,
          accountPeErr,
          reference,
        );
        if (manualMetadata) {
          const [manualTx] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          res.status(202).json({
            transaction: formatTx(manualTx ?? tx),
            pending: true,
            message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
          });
          return;
        }
        if (isDefinitiveRejection) {
          const metadata = { ...initialMetadata, accountPePayoutError: errorMessage };
          await db.update(transactionsTable)
            .set({ metadata, updatedAt: new Date() })
            .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
          await settleProviderTransaction(tx.id, "FAILED");
          req.log.warn({ txId: tx.id, reference, status: (accountPeErr as AccountPeError).status }, "AccountPe rejected Mobile Money payout; wallet reservation released");
          res.status(422).json({ error: "ProviderFailed", message: errorMessage });
          return;
        }
        await db.update(transactionsTable)
          .set({
            metadata: { ...initialMetadata, accountPePayoutTransportError: errorMessage },
            updatedAt: new Date(),
          })
          .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        req.log.warn({ err: accountPeErr, txId: tx.id, reference }, "AccountPe payout outcome is uncertain; keeping wallet reservation");
        res.status(202).json({
          transaction: formatTx(tx),
          provider: "ACCOUNTPE",
          pending: true,
          message: "Retrait en cours de vérification. Le solde reste réservé jusqu’à confirmation du fournisseur.",
        });
        return;
      }
    }
    if (provider === "PAYDUNYA") {
      let disburseToken = "";
      let tokenPersisted = false;
      let txWithToken = tx;
      try {
        const created = await createPaydunyaDisbursement({
          accountAlias: paydunyaAccountAlias!,
          amount: phoneNetAmount,
          withdrawMode: String(serviceId),
        });
        disburseToken = typeof created.disburse_token === "string" ? created.disburse_token.trim() : "";
        if (!disburseToken) {
          throw new PaydunyaApiError("PayDunya n’a pas retourné de référence de retrait.", 502, "INVALID_DISBURSEMENT_RESPONSE");
        }
        const metadata = {
          ...(tx.metadata as Record<string, unknown>),
          provider: "PAYDUNYA",
          providerAmount: phoneNetAmount,
          paydunyaToken: disburseToken,
          paydunyaWithdrawalMode: String(serviceId),
          paydunyaStatus: "created",
        };
        txWithToken = { ...tx, providerReference: disburseToken, metadata };
        const tokenSaveResult = await db.update(transactionsTable).set({
          providerReference: disburseToken,
          metadata,
          updatedAt: new Date(),
        }).where(and(
          eq(transactionsTable.id, tx.id),
          eq(transactionsTable.status, "PENDING"),
        ));
        if (affectedRows(tokenSaveResult) === 0) {
          throw new Error("Could not persist PayDunya payout token");
        }
        tokenPersisted = true;

        try {
          await submitPaydunyaDisbursement({ disburseToken, reference });
        } catch (submitError) {
          const manualMetadata = await markManualBalanceWithdrawal(
            tx.id,
            "PAYDUNYA",
            reference,
            metadata,
            submitError,
            disburseToken,
          );
          if (manualMetadata) {
            const [manualTx] = await db.select().from(transactionsTable)
              .where(eq(transactionsTable.id, tx.id))
              .limit(1);
            res.status(202).json({
              transaction: formatTx(manualTx ?? txWithToken),
              pending: true,
              message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
            });
            return;
          }
          req.log.warn(
            { txId: tx.id, reference, responseCode: submitError instanceof PaydunyaApiError ? submitError.responseCode : undefined },
            "PayDunya payout submit response uncertain; verifying the same token",
          );
        }
      } catch (err) {
        if (!disburseToken || !tokenPersisted) {
          const code = err instanceof PaydunyaApiError ? err.responseCode ?? err.name : "REQUEST_FAILED";
          const manualMetadata = await markManualBalanceWithdrawal(
            tx.id,
            "PAYDUNYA",
            reference,
            { ...(tx.metadata as Record<string, unknown>), provider: "PAYDUNYA" },
            err,
          );
          if (manualMetadata) {
            const [manualTx] = await db.select().from(transactionsTable)
              .where(eq(transactionsTable.id, tx.id))
              .limit(1);
            res.status(202).json({
              transaction: formatTx(manualTx ?? tx),
              pending: true,
              message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
            });
            return;
          }
          await markPaydunyaTransactionFailed(tx, code);
          req.log.error({ txId: tx.id, reference, code }, "PayDunya payout could not be created; wallet reservation released");
          res.status(err instanceof PaydunyaApiError ? err.status ?? 502 : 502).json({
            error: "ProviderError",
            message: err instanceof Error ? err.message : "La demande de retrait PayDunya a échoué.",
          });
          return;
        }
        req.log.warn({ txId: tx.id, reference }, "PayDunya payout submission could not be verified immediately");
      }

      if (disburseToken) {
        try {
          const result = await reconcilePaydunyaTransaction(txWithToken);
          if (result.state === "SETTLED" && result.status === "FAILED") {
            res.status(422).json({
              error: "ProviderFailed",
              message: "PayDunya a refusé le retrait. Le solde réservé a été recrédité.",
            });
            return;
          }
          const [currentTx] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          res.status(201).json({
            transaction: formatTx(currentTx ?? txWithToken),
            feeBreakdown,
            feeBearer,
            provider: "PAYDUNYA",
            pending: result.state !== "SETTLED",
            message: result.state === "SETTLED"
              ? "Retrait PayDunya effectué."
              : "Retrait en cours de traitement par PayDunya.",
          });
        } catch (err) {
          req.log.warn({ txId: tx.id, reference, err }, "PayDunya payout status remains unverified; reservation retained");
          res.status(202).json({
            transaction: formatTx(txWithToken),
            provider: "PAYDUNYA",
            pending: true,
            message: "Retrait en vérification. Le solde reste réservé jusqu’à confirmation de PayDunya.",
          });
        }
        return;
      }
      return;
    }
    // ─── Maviance withdrawal ─────────────────────────────────────────────────
    if (provider === "MAVIANCE") {
      const mavPhone = normalizeMaviancePhone(phone, country);
      let mavResult: Awaited<ReturnType<typeof mavInitWithdrawal>>;
      try {
        mavResult = await mavInitWithdrawal({
          serviceId: serviceId as number,
          amount: pixPayAmount,
          currency,
          phone: mavPhone,
           serviceNumber: getMavianceServiceNumber(country, operator, phone),
          trid: reference,
        });
      } catch (mavErr) {
        const manualMetadata = await markManualBalanceWithdrawal(
          tx.id,
          "MAVIANCE",
          reference,
          (tx.metadata as Record<string, unknown> | null) ?? {},
          mavErr,
        );
        if (manualMetadata) {
          const [manualTx] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, tx.id))
            .limit(1);
          res.status(202).json({
            transaction: formatTx(manualTx ?? tx),
            pending: true,
            message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
          });
          return;
        }
        // Refund wallet immediately on provider call failure
        const cw = await getOrCreateWallet(req.userId!, currency, country);
        if (cw) {
          await db.update(walletsTable).set({
            balance: (parseFloat(cw.balance) + walletDebit).toFixed(2),
            updatedAt: new Date(),
          }).where(eq(walletsTable.id, cw.id));
        }
        await db.update(transactionsTable).set({ status: "FAILED", updatedAt: new Date() }).where(eq(transactionsTable.id, tx.id));
        req.log.error({ err: mavErr, txId: tx.id }, "Maviance withdrawal call failed — wallet refunded");
        const msg = mavErr instanceof Error ? mavErr.message : "Retrait Maviance échoué";
        res.status(500).json({ error: "ProviderError", message: msg });
        return;
      }

      const isImmediatelyFailed = isMavianceFailed(mavResult.collect.status);
      const mavInitiatedAt = new Date().toISOString();
      let mavMetadata: Record<string, unknown> = {
        initiatedAt: mavInitiatedAt,
        mavInitiatedAt,
        feeBearer, flow, walletDebit, providerAmount: pixPayAmount, provider: "MAVIANCE",
        mavPayToken: mavResult.payToken,
        mavQuoteId: mavResult.quote.quoteId,
        mavCollectStatus: mavResult.collect.status,
        mavErrorCode: mavResult.collect.errorCode,
        mavMessage: mavResult.collect.message,
        mavQuoteFees: mavResult.quote.fees,
      };
      const manualMetadata = isImmediatelyFailed
        ? await markManualBalanceWithdrawal(
            tx.id,
            "MAVIANCE",
            reference,
            mavMetadata,
            mavResult.collect,
            mavResult.payToken,
          )
        : null;
      if (manualMetadata) mavMetadata = manualMetadata;

      await db.update(transactionsTable).set({
        providerReference: mavResult.payToken,
        status: isImmediatelyFailed && !manualMetadata ? "FAILED" : "PENDING",
        metadata: mavMetadata,
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx.id));

      if (isImmediatelyFailed && manualMetadata) {
        const [manualTx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, tx.id))
          .limit(1);
        res.status(202).json({
          transaction: formatTx(manualTx ?? tx),
          pending: true,
          message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
        });
        return;
      }

      if (isImmediatelyFailed) {
        // Refund wallet
        const cw = await getOrCreateWallet(req.userId!, currency, country);
        if (cw) {
          await db.update(walletsTable).set({
            balance: (parseFloat(cw.balance) + walletDebit).toFixed(2),
            updatedAt: new Date(),
          }).where(eq(walletsTable.id, cw.id));
        }
        req.log.warn({ txId: tx.id, payToken: mavResult.payToken, status: mavResult.collect.status }, "Maviance withdrawal immediately FAILED — wallet refunded");
        res.status(422).json({
          error: "ProviderFailed",
          message: "Le retrait a été refusé par l'opérateur. Votre solde a été remboursé.",
        });
        return;
      }

      req.log.info({ txId: tx.id, payToken: mavResult.payToken, status: mavResult.collect.status }, "Maviance withdrawal initiated — awaiting IPN");
      res.status(201).json({
        transaction: formatTx(tx),
        feeBreakdown, feeBearer, flow,
        provider: "MAVIANCE",
        status: mavResult.collect.status,
        message: "Retrait en cours — vous recevrez les fonds sur votre téléphone.",
        pending: true,
      });
      return;
    }

    // ─── PixPay withdrawal (default) ─────────────────────────────────────────
    const pixParams: PixPayCallParams = {
      currency,
      serviceId: serviceId as number,
      amount: pixPayAmount,
      phone: preservePixPayPhone(phone),
      customData: reference,
    };

    if (flow === "WAVE") {
      const waveBusinessNameId = await getPlatformConfig("WAVE_BUSINESS_NAME_ID");
      const waveRedirectUrl = await getPlatformConfig("WAVE_REDIRECT_URL");
      const waveRedirectErrorUrl = await getPlatformConfig("WAVE_REDIRECT_ERROR_URL");
      if (waveBusinessNameId) {
        pixParams.businessNameId = waveBusinessNameId;
        pixParams.redirectUrl = waveRedirectUrl ?? "";
        pixParams.redirectErrorUrl = waveRedirectErrorUrl ?? "";
      }
    }

    const pixResult = await callPixPayAirtime(pixParams);

    const isPixFailed = ["FAILED", "REJECTED"].includes(pixResult.state.toUpperCase());
    let pixMetadata: Record<string, unknown> = {
      initiatedAt: new Date().toISOString(),
      feeBearer,
      flow,
      provider: "PIXPAY",
      pixState: pixResult.state,
      pixMessage: pixResult.message,
      smsLink: pixResult.smsLink,
    };
    const manualMetadata = isPixFailed
      ? await markManualBalanceWithdrawal(
          tx.id,
          "PIXPAY",
          reference,
          pixMetadata,
          pixResult,
          pixResult.pixTransactionId || null,
        )
      : null;
    if (manualMetadata) pixMetadata = manualMetadata;

    await db
      .update(transactionsTable)
      .set({
        providerReference: pixResult.pixTransactionId || null,
        status: isPixFailed && !manualMetadata ? "FAILED" : "PENDING",
        metadata: pixMetadata,
        updatedAt: new Date(),
      })
      .where(eq(transactionsTable.id, tx.id));

    if (isPixFailed && manualMetadata) {
      const [manualTx] = await db.select().from(transactionsTable)
        .where(eq(transactionsTable.id, tx.id))
        .limit(1);
      res.status(202).json({
        transaction: formatTx(manualTx ?? tx),
        pending: true,
        message: "Votre retrait est en attente de traitement. Le montant reste réservé.",
      });
      return;
    }

    if (isPixFailed) {
      // Refund the wallet since the withdrawal failed immediately
      const currentWallet = await getOrCreateWallet(req.userId!, currency, country);
      if (currentWallet) {
        await db.update(walletsTable).set({
          balance: (parseFloat(currentWallet.balance) + walletDebit).toFixed(2),
          updatedAt: new Date(),
        }).where(eq(walletsTable.id, currentWallet.id));
      }
      req.log.warn(
        { txId: tx.id, pixId: pixResult.pixTransactionId, pixState: pixResult.state },
        "PixPay withdrawal immediately FAILED — wallet refunded"
      );
      res.status(422).json({
        error: "PixPayFailed",
        message: pixResult.message
          ? `Le retrait a été refusé : ${pixResult.message}. Votre solde a été remboursé.`
          : "Le retrait a été refusé par l'opérateur. Le service peut être temporairement indisponible ou votre numéro de téléphone est invalide. Votre solde a été remboursé.",
      });
      return;
    }

    req.log.info(
      { txId: tx.id, pixId: pixResult.pixTransactionId, pixState: pixResult.state },
      "PixPay withdrawal initiated — awaiting IPN"
    );

    res.status(201).json({
      transaction: formatTx(tx),
      feeBreakdown,
      feeBearer,
      flow,
      provider: "PIXPAY",
      pixState: pixResult.state,
      smsLink: pixResult.smsLink,
      message: pixResult.message,
      pending: true,
    });
  } catch (err) {
    req.log.error({ err, reference }, "Withdrawal error");
    const msg = err instanceof Error ? err.message : "Retrait échoué";
    res.status(500).json({ error: "InternalError", message: msg });
  }
});

// POST /transactions/card-deposit — collect via Visa/Mastercard (Maviance e-nkap)
router.post("/card-deposit", authMiddleware, transactionRateLimit, async (req: AuthRequest, res) => {
  const schema = z.object({
    amount:      z.number()
      .finite()
      .min(100)
      .max(Number.MAX_SAFE_INTEGER / 100)
      .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7, "Montant invalide"),
    // e-nkap card collection supported currencies only (no XOF/CDF)
    currency:    z.enum(["XAF", "NGN", "USD", "EUR", "GBP", "CAD"]),
    country:     z.string().regex(/^[A-Z]{2}$/),
    redirectUrl: z.string().url().refine((value) => isSafePaymentReturnUrl(value), "URL de retour non autorisée").optional(),
    cancelUrl:   z.string().url().refine((value) => isSafePaymentReturnUrl(value), "URL d’annulation non autorisée").optional(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Paramètres invalides pour le dépôt par carte" });
    return;
  }

  const { amount, currency, country, redirectUrl, cancelUrl } = parse.data;
  const configuredMinimum = await getTransactionMinimum(currency, "DEPOSIT");
  const cardMinimum = Math.max(100, configuredMinimum);
  if (amount < cardMinimum) {
    res.status(400).json({
      error: "AmountTooLow",
      message: `Le montant minimum de dépôt par carte est de ${cardMinimum.toLocaleString("fr-FR")} ${currency}.`,
    });
    return;
  }
  const reference = generateReference();

  try {
    let availability: ReturnType<typeof toCustomerOperatorAvailability>;
    try {
      availability = toCustomerOperatorAvailability(await getAvailableOperatorMap(req.userId));
    } catch (error) {
      req.log.error({ err: error, country }, "Afribapay country validation failed for card deposit");
      res.status(503).json({
        error: "CatalogUnavailable",
        message: "Le catalogue Afribapay est temporairement indisponible.",
      });
      return;
    }
    if (!availability[country]?.deposit.length) {
      res.status(400).json({
        error: "UnsupportedAfribapayCountry",
        message: "Les dépôts par carte sont limités aux pays Afribapay actifs pour ce compte.",
      });
      return;
    }
    // Fee for card deposits — use default margin as fee (no PixPay operator table for cards)
    const defMargin = await getDefaultMargin();
    const feeAmt    = Math.round(amount * defMargin);
    const netAmount = amount - feeAmt;

    // IPN callback URL for e-nkap to notify us
    const ipnBase = getMavianceIpnUrl("/api/ipn/enkap");
    // Use provided redirectUrl or fall back to APP_URL
    const successUrl = redirectUrl ?? (process.env["APP_URL"] ? `${process.env["APP_URL"]}/dashboard?ref=${reference}` : `http://localhost:5000/dashboard?ref=${reference}`);
    const failUrl    = cancelUrl ?? successUrl;

    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
      userId: req.userId!,
      type: "DEPOSIT",
      status: "PENDING",
      amount: amount.toString(),
      fee: feeAmt.toString(),
      netAmount: netAmount.toString(),
      currency,
      country,
      operator: "CARD",
      phone: null,
      reference,
      feeRate: defMargin.toString(),
      yookpayMargin: feeAmt.toString(),
      metadata: {
        initiatedAt: new Date().toISOString(),
        provider: "MAVIANCE_ENKAP",
        paymentMethod: "CARD",
        successUrl,
        failUrl,
        ipnBase,
      },
    });

    await createAdminNotification(
      "DEPOSIT",
      "Nouveau dépôt par carte",
      `Compte #${req.userId} · ${amount} ${currency} · ${country} · réf ${reference}.`,
      tx.id,
    );

    req.log.info({ txId: tx.id, reference, amount, currency, country }, "Card deposit created — calling Maviance e-nkap");

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);

    let order: Awaited<ReturnType<typeof enkapPlaceOrder>>;
    try {
      order = await enkapPlaceOrder({
        amount,
        currency,
        merchantReference: reference,
        description: "Dépôt YookPay par carte",
        customerName: user?.name ?? "Client YookPay",
        email: user?.email ?? undefined,
        langKey: "fr",
        returnUrl: successUrl,
        notificationUrl: `${ipnBase}`,
      });
    } catch (err) {
      await db.update(transactionsTable).set({
        status: "FAILED",
        metadata: {
          ...(tx.metadata as object ?? {}),
          providerError: err instanceof Error ? err.message : String(err),
        },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx.id));
      throw err;
    }

    await db.update(transactionsTable).set({
      providerReference: order.orderTransactionId,
      metadata: {
        initiatedAt: new Date().toISOString(),
        provider: "MAVIANCE_ENKAP",
        paymentMethod: "CARD",
        enkapOrderTransactionId: order.orderTransactionId,
        enkapRedirectUrl: order.redirectUrl,
        successUrl,
        failUrl,
      },
      updatedAt: new Date(),
    }).where(eq(transactionsTable.id, tx.id));

    req.log.info({ txId: tx.id, orderTxId: order.orderTransactionId, redirectUrl: order.redirectUrl }, "Maviance e-nkap card deposit initiated");

    res.status(201).json({
      transaction: formatTx(tx),
      provider: "MAVIANCE_ENKAP",
      redirectUrl: order.redirectUrl,
      payToken: order.orderTransactionId,
      message: "Redirigez l'utilisateur vers redirectUrl pour compléter le paiement par carte.",
      pending: true,
    });
  } catch (err) {
    req.log.error({ err, reference }, "Card deposit error");
    const msg = err instanceof Error ? err.message : "Dépôt par carte échoué";
    res.status(500).json({ error: "InternalError", message: msg });
  }
});

// POST /transactions/transfer
router.post("/transfer", authMiddleware, transactionRateLimit, async (req: AuthRequest, res) => {
  const schema = z.object({
    amount: z.number().min(100),
    fromCurrency: z.enum(["XAF", "XOF", "CDF"]),
    toCurrency: z.enum(["XAF", "XOF", "CDF"]),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Invalid transfer parameters" });
    return;
  }

  const { amount, fromCurrency, toCurrency } = parse.data;
  if (fromCurrency === toCurrency) {
    res.status(400).json({ error: "BadRequest", message: "From and to currency must be different" });
    return;
  }

  const reference = generateReference();
  const countryMap: Record<string, Country> = { XAF: "CM", XOF: "SN", CDF: "CD" };
  const fromCountry = countryMap[fromCurrency] as Country;

  // Transfer fee: user-specific override > platform conversion fee > default 1.9%
  let platformRate = 0.019;
  try {
    const pairs = [fromCurrency, toCurrency].sort().join(":");
    const res = await db.execute(sql`SELECT rate FROM conversion_fees WHERE pair = ${pairs} LIMIT 1`);
    if (res.rows.length > 0) {
      platformRate = parseFloat(String((res.rows[0] as any).rate));
    }
  } catch { /* ignore, use default */ }
  const globalTransferRate = await getUserFeeRate(req.userId!, GLOBAL_COUNTRY, GLOBAL_OPERATOR, "TRANSFER") ?? platformRate;
  const fee = Math.round(amount * globalTransferRate);
  const netAmount = amount - fee;

  try {
    const [fromWallet] = await db
      .select()
      .from(walletsTable)
      .where(and(eq(walletsTable.userId, req.userId!), eq(walletsTable.currency, fromCurrency)))
      .limit(1);

    if (!fromWallet || parseFloat(fromWallet.balance) < amount) {
      res.status(400).json({ error: "InsufficientFunds", message: "Insufficient wallet balance" });
      return;
    }

    const [toWallet] = await db
      .select()
      .from(walletsTable)
      .where(and(eq(walletsTable.userId, req.userId!), eq(walletsTable.currency, toCurrency)))
      .limit(1);

    if (!toWallet) {
      res.status(404).json({ error: "NotFound", message: "Target wallet not found" });
      return;
    }

    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
        userId: req.userId!,
        type: "TRANSFER",
        status: "PENDING",
        amount: amount.toString(),
        fee: fee.toString(),
        netAmount: netAmount.toString(),
        currency: fromCurrency,
        country: fromCountry,
        reference,
        feeRate: globalTransferRate.toString(),
        metadata: { fromCurrency, toCurrency, initiatedAt: new Date().toISOString() },
      });

    // Deduct from source wallet
    await db
      .update(walletsTable)
      .set({
        balance: (parseFloat(fromWallet.balance) - amount).toString(),
        updatedAt: new Date(),
      })
      .where(eq(walletsTable.id, fromWallet.id));

    // Add to target wallet (using netAmount as converted amount - in real scenario, apply exchange rate)
    await db
      .update(walletsTable)
      .set({
        balance: (parseFloat(toWallet.balance) + netAmount).toString(),
        updatedAt: new Date(),
      })
      .where(eq(walletsTable.id, toWallet.id));

    await db
      .update(transactionsTable)
      .set({ status: "SUCCESS", updatedAt: new Date() })
      .where(eq(transactionsTable.id, tx.id));
    const [updatedTx] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1);

    req.log.info(
      { txId: tx.id, reference, userId: req.userId, amount, fromCurrency, toCurrency, fee, netAmount },
      "Transfer SUCCESS"
    );

    res.status(201).json({
      transaction: formatTx(updatedTx),
      feeBreakdown: {
        grossAmount: amount,
        feeRate: globalTransferRate,
        feeAmount: fee,
        netAmount,
        currency: fromCurrency,
        operator: "INTERNAL",
        country: fromCountry,
      },
      message: `Transfer of ${amount} ${fromCurrency} → ${toCurrency} completed`,
    });
  } catch (err) {
    req.log.error({ err, reference }, "Transfer error");
    res.status(500).json({ error: "InternalError", message: "Transfer failed" });
  }
});

// POST /transactions/crypto-deposit
// Creates an IziChangePay USDT direct-charge address for the user
router.post("/crypto-deposit", authMiddleware, transactionRateLimit, async (req: AuthRequest, res) => {
  const schema = z.object({
    amountUsdt: z.union([
      z.string().regex(/^(?=.*[1-9])\d{1,18}(\.\d{1,2})?$/, "Montant USDT invalide"),
      z.number().min(0.01, "Montant USDT invalide").max(1_000_000_000),
    ]).transform((value) => typeof value === "number" ? value.toFixed(2) : value),
    networkCode: z.string().refine(
      (code) => USDT_NETWORKS.some((network) => network.assetCode === code),
      "Réseau USDT indisponible",
    ),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Montant USDT invalide" });
    return;
  }
  const amountUsdt = Number(parse.data.amountUsdt);
  const requestedCoin = parse.data.networkCode;
  const selectedNetwork = USDT_NETWORKS.find((network) => network.assetCode === requestedCoin)!;
  const minimumAmount = await getTransactionMinimum("USDT", "DEPOSIT");
  if (!Number.isFinite(amountUsdt) || amountUsdt < minimumAmount) {
    res.status(400).json({ error: "BelowMinimum", message: `Montant minimum de dépôt : ${minimumAmount} USDT` });
    return;
  }
  try {
    assertIziPayConfigured();
  } catch (err) {
    res.status(503).json({
      error: "ProviderUnavailable",
      message: err instanceof Error ? err.message : "IziChangePay n’est pas configuré.",
    });
    return;
  }

  const customDepositRate = await getUserFeeRate(req.userId!, "USDT", "IZICHANGE", "DEPOSIT");
  const depositFeeRate = customDepositRate ?? 0.02;
  const depositFee = Number((amountUsdt * depositFeeRate).toFixed(2));
  const depositNet = Number((amountUsdt - depositFee).toFixed(2));

  const reference = generateReference();

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    if (!user?.email) {
      res.status(400).json({ error: "CustomerProfileRequired", message: "Un courriel est requis pour créer le paiement." });
      return;
    }
    const nameParts = (user.name ?? "").trim().split(/\s+/).filter(Boolean);
    if (!nameParts.length) {
      res.status(400).json({ error: "CustomerProfileRequired", message: "Ajoutez votre nom au profil avant de créer le paiement." });
      return;
    }
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(" ") || firstName;

    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
        userId: req.userId!,
        type: "DEPOSIT",
        status: "PENDING",
        amount: amountUsdt.toFixed(2),
        fee: depositFee.toFixed(2),
        netAmount: depositNet.toFixed(2),
        currency: "USDT",
        country: "ZZ",
        operator: "CRYPTO",
        reference,
        feeRate: depositFeeRate.toString(),
        metadata: {
          provider: "IZICHANGE",
          merchantReference: reference,
          idempotencyKey: reference,
          requestedAmount: amountUsdt.toFixed(2),
          requestedAssetCode: requestedCoin,
          initiatedAt: new Date().toISOString(),
        },
      });

    await createAdminNotification(
      "DEPOSIT",
      "Nouveau dépôt USDT",
      `Compte #${req.userId} · ${amountUsdt.toFixed(2)} USDT · ${selectedNetwork.label} · réf ${reference}.`,
      tx.id,
    );

    try {
      const result = await createIziDirectCharge({
        requestedCoin,
        amount: amountUsdt.toFixed(2),
        customer: { firstName, lastName, email: user.email },
        merchantReference: reference,
        metadata: { transactionId: tx.id, userId: req.userId, source: "yookpay_wallet_deposit" },
      });
      if (!result.id || !result.depositAddress) {
        await updatePendingIziPayMetadata(tx.id, {
          provider: "IZICHANGE",
          creationOutcomeUnknown: true,
          providerResponseMissingAddress: true,
          merchantReference: reference,
        });
        res.status(502).json({ error: "ProviderResponseInvalid", message: "IziChangePay n’a pas retourné l’adresse de dépôt. La demande reste en vérification." });
        return;
      }

      await db.update(transactionsTable).set({
        providerReference: result.id,
        metadata: {
          provider: "IZICHANGE",
          izipayPaymentIntentId: result.id,
          merchantReference: reference,
          idempotencyKey: reference,
          payAddress: result.depositAddress,
          payMemo: result.depositMemo ?? result.memo ?? null,
          payCurrency: "USDT",
          assetCode: result.assetCode ?? requestedCoin,
          networkCode: requestedCoin,
          payAmount: result.amountToSend ?? amountUsdt.toFixed(2),
          expiresAt: result.expiresAt ?? null,
          initiatedAt: new Date().toISOString(),
        },
      }).where(eq(transactionsTable.id, tx.id));
      const [updatedTx] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1);
      res.status(201).json({
        transaction: formatTx(updatedTx ?? tx),
        payAddress: result.depositAddress,
        payMemo: result.depositMemo ?? result.memo ?? null,
        paymentIntentId: result.id,
        payAmount: result.amountToSend ?? amountUsdt.toFixed(2),
        payCurrency: "USDT",
        network: selectedNetwork.label,
        networkCode: requestedCoin,
        expiresAt: result.expiresAt ?? null,
        paymentLink: result.paymentLink ?? null,
        message: "Envoyez le montant USDT indiqué à l’adresse. La confirmation sera mise à jour automatiquement.",
      });
    } catch (providerError) {
      const definiteRejection = providerError instanceof IziPayApiError &&
        providerError.statusCode >= 400 &&
        providerError.statusCode < 500 &&
        providerError.statusCode !== 408 &&
        providerError.statusCode !== 409;
      req.log.error({ err: providerError, reference }, "IziChangePay direct-charge request failed");
      if (definiteRejection) {
        await db.update(transactionsTable).set({
          status: "FAILED",
          metadata: {
            provider: "IZICHANGE",
            merchantReference: reference,
            creationRejected: true,
            providerErrorCode: providerError.code ?? null,
            initiatedAt: new Date().toISOString(),
          },
          updatedAt: new Date(),
        }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        res.status(400).json({
          error: "IziChangePayError",
          message: providerError.message,
          transactionId: tx.id,
        });
        return;
      }
      await updatePendingIziPayMetadata(tx.id, {
        provider: "IZICHANGE",
        merchantReference: reference,
        creationOutcomeUnknown: true,
        lastProviderError: providerError instanceof Error ? providerError.message : "unknown",
      });
      res.status(503).json({
        error: "ProviderConfirmationPending",
        message: "La réponse d’IziChangePay est incertaine. La demande est conservée pour vérification; ne la relancez pas tout de suite.",
        transactionId: tx.id,
        reference,
      });
      return;
    }
  } catch (err) {
    req.log.error({ err, reference }, "IziChangePay crypto deposit error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de la création du dépôt crypto" });
  }
});

// POST /transactions/crypto-withdraw
// Request a USDT withdrawal to an external crypto address
router.post("/crypto-withdraw", authMiddleware, requireVerification("kyc"), transactionRateLimit, async (req: AuthRequest, res) => {
  const schema = z.object({
    amountUsdt: z.union([
      z.string().regex(/^(?=.*[1-9])\d{1,18}(\.\d{1,2})?$/, "Montant USDT invalide"),
      z.number().min(0.01, "Montant USDT invalide").max(1_000_000_000),
    ]).transform((value) => typeof value === "number" ? value.toFixed(2) : value),
    address: z.string().min(20, "Adresse crypto invalide"),
    networkCode: z.string().optional(),
    network: z.enum(["TRC20", "ERC20"]).optional(),
  }).superRefine((value, ctx) => {
    if (value.networkCode && !USDT_NETWORKS.some((network) => network.assetCode === value.networkCode)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["networkCode"], message: "Réseau USDT indisponible" });
    }
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Paramètres invalides" });
    return;
  }
  const amountUsdt = Number(parse.data.amountUsdt);
  const { address } = parse.data;
  const requestedAssetCode = parse.data.networkCode ?? `USDT.${parse.data.network ?? "TRC20"}`;
  const selectedNetwork = USDT_NETWORKS.find((item) => item.assetCode === requestedAssetCode)!;
  const network = requestedAssetCode.slice("USDT.".length);
  const minimumAmount = await getTransactionMinimum("USDT", "WITHDRAWAL");
  if (!Number.isFinite(amountUsdt) || amountUsdt < minimumAmount) {
    res.status(400).json({ error: "BelowMinimum", message: `Montant minimum de retrait : ${minimumAmount} USDT` });
    return;
  }
  try {
    assertIziPayConfigured();
  } catch (err) {
    res.status(503).json({
      error: "ProviderUnavailable",
      message: err instanceof Error ? err.message : "IziChangePay n’est pas configuré.",
    });
    return;
  }

  // Fee on crypto withdrawals: check per-user override, fallback to 2%
  const customWithdrawRate = await getUserFeeRate(req.userId!, "USDT", "CRYPTO", "WITHDRAWAL");
  const feeRate = customWithdrawRate ?? 0.02;
  const fee = Number((amountUsdt * feeRate).toFixed(2));
  const netAmount = Number((amountUsdt - fee).toFixed(2));

  try {
    const [usdtWallet] = await db
      .select()
      .from(walletsTable)
      .where(and(
        eq(walletsTable.userId, req.userId!),
        eq(walletsTable.currency, "USDT"),
        eq(walletsTable.country, "ZZ"),
      ))
      .limit(1);

    const lockedUsdtBal = parseFloat((usdtWallet as any)?.lockedBalance ?? "0");
    const available = usdtWallet
      ? parseFloat(usdtWallet.balance) - lockedUsdtBal
      : 0;

    if (available < amountUsdt) {
      const lockedMsg = lockedUsdtBal > 0 ? ` (${lockedUsdtBal.toFixed(4)} USDT verrouillés en échange en attente d'admin)` : "";
      res.status(400).json({ error: "InsufficientFunds", message: `Solde USDT disponible insuffisant — ${available.toFixed(4)} USDT disponibles${lockedMsg}` });
      return;
    }

    const reference = generateReference();

    // Deduct from wallet immediately (lock funds)
    await db.update(walletsTable).set({
      balance: (parseFloat(usdtWallet.balance) - amountUsdt).toFixed(2),
      updatedAt: new Date(),
    }).where(eq(walletsTable.id, usdtWallet.id));

    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
        userId: req.userId!,
        type: "WITHDRAWAL",
        status: "PENDING",
        amount: amountUsdt.toFixed(2),
        fee: fee.toFixed(2),
        netAmount: netAmount.toFixed(2),
        currency: "USDT",
        country: "ZZ",
        operator: "CRYPTO",
        reference,
        feeRate: feeRate.toString(),
        metadata: {
          provider: "IZICHANGE",
          address,
          network,
          assetCode: requestedAssetCode,
          merchantReference: reference,
          idempotencyKey: reference,
          initiatedAt: new Date().toISOString(),
        },
      });

    await createAdminNotification(
      "WITHDRAWAL",
      "Nouveau retrait crypto",
      `Compte #${req.userId} · ${amountUsdt} USDT · ${network} · réf ${reference}.`,
      tx.id,
    );

    try {
      const assetCode = requestedAssetCode;
      const result = await createIziPayout({
        assetCode,
        amount: netAmount.toFixed(2),
        destinationAddress: address,
        merchantReference: reference,
        feeBearer: "merchant",
      });

      await db.update(transactionsTable).set({
        providerReference: result.id,
        metadata: {
          provider: "IZICHANGE",
          address,
          network,
          assetCode,
          merchantReference: reference,
          idempotencyKey: reference,
          izipayPayoutId: result.id,
          izipayStatus: result.status,
          initiatedAt: new Date().toISOString(),
        },
        updatedAt: new Date(),
      }).where(eq(transactionsTable.id, tx.id));
      const [updatedTx] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1);
      res.status(201).json({
        transaction: formatTx(updatedTx ?? tx),
        address,
        network,
        networkLabel: selectedNetwork.label,
        networkCode: requestedAssetCode,
        assetCode,
        netAmount: netAmount.toFixed(2),
        fee: fee.toFixed(2),
        message: "Votre retrait IziChangePay est en attente de confirmation. Le solde sera rétabli si le paiement échoue.",
      });
    } catch (providerError) {
      const definiteRejection = providerError instanceof IziPayApiError &&
        providerError.statusCode >= 400 &&
        providerError.statusCode < 500 &&
        providerError.statusCode !== 408 &&
        providerError.statusCode !== 409;
      req.log.error({ err: providerError, reference }, "IziChangePay payout request failed");
      if (definiteRejection) {
        await finalizeIziPayTransaction(tx.id, "FAILED", {
          provider: "IZICHANGE",
          merchantReference: reference,
          creationRejected: true,
          providerErrorCode: providerError.code ?? null,
          providerError: providerError.message,
        });
        res.status(400).json({
          error: "IziChangePayPayoutRejected",
          message: providerError.message,
          transactionId: tx.id,
        });
        return;
      }
      await updatePendingIziPayMetadata(tx.id, {
        provider: "IZICHANGE",
        merchantReference: reference,
        creationOutcomeUnknown: true,
        lastProviderError: providerError instanceof Error ? providerError.message : "unknown",
      });
      res.status(503).json({
        error: "PayoutConfirmationPending",
        message: "La réponse d’IziChangePay est incertaine. Le montant reste réservé pour vérification; ne relancez pas le retrait.",
        transactionId: tx.id,
        reference,
      });
      return;
    }
  } catch (err) {
    req.log.error({ err }, "IziChangePay crypto withdraw error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors du retrait crypto" });
  }
});

// POST /transactions/direct-exchange — atomically converts between country wallets
router.post("/direct-exchange", authMiddleware, requireVerification("kyc"), transactionRateLimit, async (req: AuthRequest, res) => {
  const parse = z.object({
    fromCountry: z.string().length(2).transform((value) => value.toUpperCase()),
    toCountry: z.string().length(2).transform((value) => value.toUpperCase()),
    amount: z.number().min(0.01).multipleOf(0.01).max(1_000_000_000),
  }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Pays source, pays de destination ou montant invalide." });
    return;
  }

  const { fromCountry, toCountry, amount } = parse.data;
  const fromCurrency = getDirectExchangeCurrency(fromCountry);
  const toCurrency = getDirectExchangeCurrency(toCountry);
  if (
    fromCountry === toCountry ||
    !fromCurrency ||
    !toCurrency ||
    !DIRECT_EXCHANGE_CURRENCIES.has(fromCurrency) ||
    !DIRECT_EXCHANGE_CURRENCIES.has(toCurrency)
  ) {
    res.status(400).json({ error: "UnsupportedConversion", message: "Cette conversion entre pays n’est pas disponible." });
    return;
  }
  if (!resolveConversionFeePair(fromCurrency, toCurrency)) {
    res.status(400).json({ error: "UnsupportedConversion", message: "Cette paire de conversion n’est pas configurée." });
    return;
  }

  const reference = generateReference();
  try {
    const minimumAmount = await getConfiguredMinimumExchangeAmount(fromCurrency);
    if (amount < minimumAmount) {
      res.status(400).json({
        error: "MinimumAmount",
        message: `Montant minimum : ${minimumAmount.toLocaleString("fr-FR")} ${fromCurrency}.`,
      });
      return;
    }

    const quote = await calculateDirectExchangeQuote(fromCurrency, toCurrency, amount);
    if (quote.convertedAmount <= 0 || quote.netSourceAmount <= 0) {
      res.status(400).json({ error: "InvalidAmount", message: "Le montant est trop faible après déduction des frais." });
      return;
    }

    const [initialSourceWallet] = await db.select().from(walletsTable).where(and(
      eq(walletsTable.userId, req.userId!),
      eq(walletsTable.currency, fromCurrency),
      eq(walletsTable.country, fromCountry),
    )).limit(1);
    if (!initialSourceWallet) {
      res.status(404).json({ error: "WalletNotFound", message: `${getDirectExchangeWalletLabel(fromCountry, fromCurrency)} introuvable.` });
      return;
    }
    const initialAvailableBalance = Number(initialSourceWallet.balance) - Number(initialSourceWallet.lockedBalance ?? "0");
    if (initialAvailableBalance < amount) {
      res.status(400).json({
        error: "InsufficientFunds",
        message: `Solde disponible insuffisant dans le ${getDirectExchangeWalletLabel(fromCountry, fromCurrency)}.`,
      });
      return;
    }

    // Creating an empty destination wallet is safe; the balance only changes in the transaction below.
    const initialTargetWallet = await getOrCreateWallet(req.userId!, toCurrency, toCountry);
    const settledTransaction = await db.transaction(async (txdb) => {
      const [sourceWallet] = await txdb.select().from(walletsTable).where(and(
        eq(walletsTable.id, initialSourceWallet.id),
        eq(walletsTable.userId, req.userId!),
        eq(walletsTable.currency, fromCurrency),
        eq(walletsTable.country, fromCountry),
      )).for("update").limit(1);
      const [targetWallet] = await txdb.select().from(walletsTable).where(and(
        eq(walletsTable.id, initialTargetWallet.id),
        eq(walletsTable.userId, req.userId!),
        eq(walletsTable.currency, toCurrency),
        eq(walletsTable.country, toCountry),
      )).for("update").limit(1);

      if (!sourceWallet || !targetWallet) {
        throw new Error("CONVERSION_WALLET_NOT_FOUND");
      }
      const availableBalance = Number(sourceWallet.balance) - Number(sourceWallet.lockedBalance ?? "0");
      if (availableBalance < amount) {
        throw new Error("CONVERSION_INSUFFICIENT_FUNDS");
      }

      const createdAt = new Date();
      const transaction = await insertAndSelect<typeof transactionsTable.$inferSelect>(txdb, transactionsTable, {
        userId: req.userId!,
        type: "TRANSFER",
        status: "SUCCESS",
        amount: amount.toFixed(2),
        fee: quote.feeAmount.toFixed(2),
        netAmount: quote.convertedAmount.toFixed(2),
        currency: fromCurrency,
        country: fromCountry as Country,
        operator: "EXCHANGE",
        reference,
        feeRate: quote.feeRate.toFixed(4),
        yookpayMargin: quote.margin.toFixed(2),
        metadata: {
          exchangeType: "DIRECT_COUNTRY_CONVERSION",
          fromCountry,
          fromCurrency,
          fromWalletId: sourceWallet.id,
          toCountry,
          toCurrency,
          toWalletId: targetWallet.id,
          exchangeRate: quote.rate,
          providerFeeRate: quote.providerFeeRate,
          providerFeeAmount: quote.providerFee,
          yookpayMarginRate: quote.marginRate,
          yookpayMarginAmount: quote.margin,
          totalFee: quote.feeAmount,
          convertedAmount: quote.convertedAmount,
          completedAt: createdAt.toISOString(),
        },
      });

      await txdb.update(walletsTable).set({
        balance: (Number(sourceWallet.balance) - amount).toFixed(2),
        updatedAt: createdAt,
      }).where(eq(walletsTable.id, sourceWallet.id));
      await txdb.update(walletsTable).set({
        balance: (Number(targetWallet.balance) + quote.convertedAmount).toFixed(2),
        updatedAt: createdAt,
      }).where(eq(walletsTable.id, targetWallet.id));

      await txdb.insert(walletLedgerTable).values({
        transactionId: transaction.id,
        walletId: sourceWallet.id,
        movementType: "EXCHANGE_DEBIT",
        amount: amount.toFixed(2),
      });
      await txdb.insert(walletLedgerTable).values({
        transactionId: transaction.id,
        walletId: targetWallet.id,
        movementType: "EXCHANGE_CREDIT",
        amount: quote.convertedAmount.toFixed(2),
      });
      return transaction;
    });

    try {
      const sourceLabel = getDirectExchangeWalletLabel(fromCountry, fromCurrency);
      const destinationLabel = getDirectExchangeWalletLabel(toCountry, toCurrency);
      await createNotification(
        req.userId!,
        "EXCHANGE",
        "Conversion terminée",
        `${amount.toLocaleString("fr-FR")} ${sourceLabel} ont été convertis en ${quote.convertedAmount.toLocaleString("fr-FR")} ${destinationLabel}.`,
        settledTransaction.id,
      );
    } catch (notificationError) {
      req.log.warn({ notificationError, txId: settledTransaction.id }, "Direct exchange notification failed after settlement");
    }

    res.status(201).json({
      transaction: formatTx(settledTransaction),
      ...quote,
      fromCountry,
      toCountry,
      message: `Conversion terminée : ${quote.convertedAmount.toLocaleString("fr-FR")} ${getDirectExchangeWalletLabel(toCountry, toCurrency)} crédités directement.`,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "CONVERSION_INSUFFICIENT_FUNDS") {
      res.status(400).json({
        error: "InsufficientFunds",
        message: `Solde disponible insuffisant dans le ${getDirectExchangeWalletLabel(fromCountry, fromCurrency)}.`,
      });
      return;
    }
    req.log.error({ err, reference, userId: req.userId, fromCountry, toCountry }, "Direct exchange failed");
    res.status(500).json({ error: "InternalError", message: "La conversion n’a pas pu être effectuée." });
  }
});

// POST /transactions/exchange-step1
// Step 1: country-specific fiat wallet → USDT (credits the global USDT wallet)
router.post("/exchange-step1", authMiddleware, requireVerification("kyc"), transactionRateLimit, async (req: AuthRequest, res) => {
  const schema = z.object({
    fromCurrency: z.enum(EXCHANGE_FIAT_CURRENCIES),
    fromCountry: z.string().length(2),
    amount: z.number().positive("Montant requis"),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Paramètres invalides" });
    return;
  }
  const { fromCurrency, fromCountry, amount } = parse.data;

  try {
    const minAmount = await getConfiguredMinimumExchangeAmount(fromCurrency);
    if (amount < minAmount) {
      res.status(400).json({
        error: "MinimumAmount",
        message: `Montant minimum : ${minAmount.toLocaleString("fr-FR")} ${fromCurrency} (seuil configuré en XAF).`,
      });
      return;
    }

    const [fromWallet] = await db
      .select()
      .from(walletsTable)
      .where(and(
        eq(walletsTable.userId, req.userId!),
        eq(walletsTable.currency, fromCurrency),
        eq(walletsTable.country, fromCountry),
      ))
      .limit(1);

    if (!fromWallet) {
      res.status(404).json({ error: "WalletNotFound", message: `Portefeuille ${fromCountry}.${fromCurrency} introuvable` });
      return;
    }
    if (parseFloat(fromWallet.balance) < amount) {
      res.status(400).json({ error: "InsufficientFunds", message: `Solde ${fromCountry}.${fromCurrency} insuffisant` });
      return;
    }

    const [usdtWallet] = await db
      .select()
      .from(walletsTable)
      .where(and(
        eq(walletsTable.userId, req.userId!),
        eq(walletsTable.currency, "USDT"),
        eq(walletsTable.country, "ZZ"),
      ))
      .limit(1);

    if (!usdtWallet) {
      res.status(404).json({ error: "NotFound", message: "Wallet USDT introuvable" });
      return;
    }

    // Prefer the separately configured provider fee and platform margin for this route.
    const conversionFees = await getConversionFeeRates(fromCurrency, "USDT");
    const providerFeeRate = conversionFees?.providerFeeRate ?? await getExchangeFeeRate();
    const marginRate = conversionFees?.yookpayMarginRate ?? 0;
    const feeRate = providerFeeRate + marginRate;
    const fee = Math.round(amount * feeRate);
    const marginAmount = Math.round(amount * marginRate);
    const netAmount = amount - fee;

    // Convert to USDT via admin rate (or live FX fallback)
    const usdtAmount = await convertWithAdminRate(netAmount, fromCurrency, "USDT");
    const rate = await getEffectiveRate(fromCurrency, "USDT");

    const reference = generateReference();
    const requestedAt = new Date();
    const settlementDelayMs = randomInt(1_000, 15_001);
    const exchangeMetadata = {
      exchangeType: "FIAT_TO_USDT",
      fromCurrency,
      fromCountry,
      fromWalletId: fromWallet.id,
      toCurrency: "USDT",
      fromAmount: amount,
      usdtAmount,
      rate,
      settlementDelayMs,
      requestedAt: requestedAt.toISOString(),
    };

    // Persist a pending exchange before the randomized settlement window.
    const txEx1 = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
        userId: req.userId!,
        type: "TRANSFER",
        status: "PENDING",
        amount: amount.toString(),
        fee: fee.toString(),
        netAmount: usdtAmount.toFixed(8),
        currency: fromCurrency,
        country: fromCountry as any,
        operator: "EXCHANGE",
        reference,
        feeRate: feeRate.toString(),
        yookpayMargin: marginAmount.toFixed(2),
        metadata: exchangeMetadata,
      });
    const transactionId = txEx1.id;

    await new Promise<void>((resolve) => setTimeout(resolve, settlementDelayMs));

    const settlement = await db.transaction(async (txdb) => {
      const [pendingTx] = await txdb
        .select()
        .from(transactionsTable)
        .where(eq(transactionsTable.id, transactionId))
        .for("update")
        .limit(1);
      if (!pendingTx || pendingTx.status !== "PENDING") {
        return { completed: false as const, reason: "Cette demande d’échange a déjà été traitée." };
      }

      const [sourceWallet] = await txdb
        .select()
        .from(walletsTable)
        .where(and(
          eq(walletsTable.id, fromWallet.id),
          eq(walletsTable.userId, req.userId!),
          eq(walletsTable.currency, fromCurrency),
          eq(walletsTable.country, fromCountry),
        ))
        .for("update")
        .limit(1);
      const [targetWallet] = await txdb
        .select()
        .from(walletsTable)
        .where(and(
          eq(walletsTable.id, usdtWallet.id),
          eq(walletsTable.userId, req.userId!),
          eq(walletsTable.currency, "USDT"),
          eq(walletsTable.country, "ZZ"),
        ))
        .for("update")
        .limit(1);

      if (!sourceWallet || !targetWallet) {
        throw new Error("Wallet missing while settling fiat-to-USDT exchange");
      }

      if (parseFloat(sourceWallet.balance) < amount) {
        const failedAt = new Date();
        const metadata = {
          ...exchangeMetadata,
          failedAt: failedAt.toISOString(),
          failureReason: "Solde insuffisant au moment de la conversion.",
        };
        await txdb.update(transactionsTable).set({
          status: "FAILED",
          metadata,
          updatedAt: failedAt,
        }).where(eq(transactionsTable.id, transactionId));
        return { completed: false as const, reason: "Solde insuffisant au moment de la conversion." };
      }

      const settledAt = new Date();
      await txdb.update(walletsTable).set({
        balance: (parseFloat(sourceWallet.balance) - amount).toFixed(2),
        updatedAt: settledAt,
      }).where(eq(walletsTable.id, sourceWallet.id));
      await txdb.update(walletsTable).set({
        balance: (parseFloat(targetWallet.balance) + usdtAmount).toFixed(8),
        updatedAt: settledAt,
      }).where(eq(walletsTable.id, targetWallet.id));

      const metadata = { ...exchangeMetadata, completedAt: settledAt.toISOString() };
      await txdb.update(transactionsTable).set({
        status: "SUCCESS",
        metadata,
        updatedAt: settledAt,
      }).where(eq(transactionsTable.id, transactionId));
      await txdb.execute(sql`
        INSERT INTO crypto_exchanges (user_id, from_currency, to_currency, from_amount, usdt_amount, exchange_rate, fee_amount, status, tx_step1_id)
        VALUES (${req.userId!}, ${fromCurrency}, 'USDT', ${amount}, ${usdtAmount}, ${rate}, ${fee}, 'STEP1_DONE', ${transactionId})
      `);

      return { completed: true as const };
    });

    if (!settlement.completed) {
      res.status(400).json({
        error: "ExchangeNotCompleted",
        message: settlement.reason,
      });
      return;
    }

    const [tx] = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
      .limit(1);
    if (!tx) throw new Error("Settled exchange transaction could not be reloaded");

    await createNotification(
      req.userId!,
      "EXCHANGE",
      "Échange terminé",
      `${amount.toLocaleString("fr-FR")} ${fromCurrency} ont été convertis en ${usdtAmount.toFixed(6)} USDT.`,
      tx.id,
    );
    await createAdminNotification(
      "EXCHANGE",
      "Échange effectué",
      `Compte #${req.userId} · ${amount} ${fromCurrency} → ${usdtAmount.toFixed(6)} USDT · réf ${reference}.`,
      tx.id,
    );

    res.status(201).json({
      transaction: formatTx(tx),
      fromCurrency,
      fromAmount: amount,
      usdtAmount: parseFloat(usdtAmount.toFixed(8)),
      rate,
      fee,
      message: `${amount.toLocaleString("fr")} ${fromCountry}.${fromCurrency} ont été convertis en ${usdtAmount.toFixed(6)} USDT et crédités sur votre wallet.`,
    });
  } catch (err) {
    req.log.error({ err }, "Exchange step1 error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de l'échange" });
  }
});

// POST /transactions/exchange-step2
// Step 2: USDT → country-specific fiat wallet (locks USDT for admin approval)
router.post("/exchange-step2", authMiddleware, requireVerification("kyc"), transactionRateLimit, async (req: AuthRequest, res) => {
  const schema = z.object({
    amountUsdt: z.number().min(0.01, "Montant minimum : 0,01 USDT"),
    toCurrency: z.enum(EXCHANGE_FIAT_CURRENCIES),
    toCountry: z.string().length(2),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Paramètres invalides" });
    return;
  }
  const { amountUsdt, toCurrency, toCountry } = parse.data;

  try {
    const minimumAmount = await getConfiguredMinimumExchangeAmount("USDT");
    if (amountUsdt < minimumAmount) {
      res.status(400).json({
        error: "MinimumAmount",
        message: `Montant minimum : ${minimumAmount.toLocaleString("fr-FR")} USDT.`,
      });
      return;
    }

    const [targetWallet] = await db
      .select()
      .from(walletsTable)
      .where(and(
        eq(walletsTable.userId, req.userId!),
        eq(walletsTable.currency, toCurrency),
        eq(walletsTable.country, toCountry),
      ))
      .limit(1);

    if (!targetWallet) {
      res.status(404).json({ error: "WalletNotFound", message: `Portefeuille ${toCountry}.${toCurrency} introuvable` });
      return;
    }

    const [usdtWallet] = await db
      .select()
      .from(walletsTable)
      .where(and(eq(walletsTable.userId, req.userId!), eq(walletsTable.currency, "USDT")))
      .limit(1);

    // Check for available (unlocked) USDT
    const lockedBal = parseFloat((usdtWallet as any)?.locked_balance ?? "0");
    const totalBal = usdtWallet ? parseFloat(usdtWallet.balance) : 0;
    const available = totalBal - lockedBal;

    if (available < amountUsdt) {
      const lockedMsg = lockedBal > 0 ? ` (${lockedBal.toFixed(4)} USDT verrouillés en échange en cours)` : "";
      res.status(400).json({ error: "InsufficientFunds", message: `Solde USDT disponible insuffisant — ${available.toFixed(4)} USDT disponibles${lockedMsg}` });
      return;
    }

    // Prefer the separately configured provider fee and platform margin for this route.
    const conversionFees = await getConversionFeeRates("USDT", toCurrency);
    const providerFeeRate = conversionFees?.providerFeeRate ?? await getExchangeFeeRate();
    const marginRate = conversionFees?.yookpayMarginRate ?? 0;
    const feeRate = providerFeeRate + marginRate;
    const fee = parseFloat((amountUsdt * feeRate).toFixed(8));
    const marginAmount = parseFloat((amountUsdt * marginRate).toFixed(8));
    const netUsdt = amountUsdt - fee;

    // Estimated fiat amount via admin rate (or live FX fallback)
    const estimatedFiat = await convertWithAdminRate(netUsdt, "USDT", toCurrency);
    const rate = await getEffectiveRate("USDT", toCurrency);

    const reference = generateReference();
    // Lock USDT balance
    await db.execute(sql`
      UPDATE wallets SET locked_balance = locked_balance + ${amountUsdt}, updated_at = NOW()
      WHERE user_id = ${req.userId!} AND currency = 'USDT'
    `);

    // Create transaction (PENDING until admin confirms)
    const tx = await insertAndSelect<typeof transactionsTable.$inferSelect>(db, transactionsTable, {
        userId: req.userId!,
        type: "TRANSFER",
        status: "PENDING",
        amount: amountUsdt.toString(),
        fee: fee.toString(),
        netAmount: estimatedFiat.toFixed(2),
        currency: "USDT",
        country: toCountry as any,
        operator: "EXCHANGE",
        reference,
        feeRate: feeRate.toString(),
        yookpayMargin: marginAmount.toFixed(4),
        metadata: {
          exchangeType: "USDT_TO_FIAT",
          fromCurrency: "USDT",
          toCurrency,
          toCountry,
          toWalletId: targetWallet.id,
          amountUsdt,
          estimatedFiat,
          rate,
          pendingSince: new Date().toISOString(),
        },
      });

    // Create crypto_exchange record with PENDING_ADMIN status
    await db.execute(sql`
      INSERT INTO crypto_exchanges (user_id, from_currency, to_currency, from_amount, usdt_amount, to_amount, exchange_rate, fee_amount, status, tx_step2_id)
      VALUES (${req.userId!}, 'USDT', ${toCurrency}, ${amountUsdt}, ${amountUsdt}, ${estimatedFiat}, ${rate}, ${fee}, 'PENDING_ADMIN', ${tx.id})
    `);

    await createNotification(
      req.userId!,
      "EXCHANGE",
      "Demande d’échange envoyée",
      `Votre demande de conversion de ${amountUsdt.toFixed(2)} USDT vers ${toCurrency} est en attente de validation.`,
      tx.id,
    );
    await createAdminNotification(
      "EXCHANGE",
      "Nouvelle demande d’échange",
      `Compte #${req.userId} · ${amountUsdt.toFixed(2)} USDT vers ${estimatedFiat.toFixed(2)} ${toCountry}.${toCurrency} · réf ${reference}.`,
      tx.id,
    );

    res.status(201).json({
      transaction: formatTx(tx),
      amountUsdt,
      toCurrency,
      estimatedFiat: parseFloat(estimatedFiat.toFixed(2)),
      rate,
      fee,
      message: `Demande envoyée à l'admin. Votre wallet ${toCountry}.${toCurrency} sera crédité de ≈ ${estimatedFiat.toFixed(0)} ${toCurrency} sous 24-48h après confirmation.`,
    });
  } catch (err) {
    req.log.error({ err }, "Exchange step2 error");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de la demande d'échange" });
  }
});

// Retired: this unsigned generic endpoint allowed callers to set transaction
// outcomes directly. Provider-specific signed/re-verified callbacks are used.
router.post("/webhook", (_req, res) => {
  res.status(410).json({
    error: "Gone",
    message: "Ce webhook générique n’est plus accepté. Utilisez le callback sécurisé de votre fournisseur.",
  });
});

// POST /transactions/:id/notify — send webhook notification to merchant's configured URL
router.post("/:id/notify", authMiddleware, async (req: AuthRequest, res) => {
  const txId = parseInt(String(req.params.id), 10);
  if (isNaN(txId)) {
    res.status(400).json({ error: "ValidationError", message: "ID de transaction invalide." });
    return;
  }

  try {
    // Fetch transaction (must belong to authenticated user)
    const [tx] = await db
      .select()
      .from(transactionsTable)
      .where(and(eq(transactionsTable.id, txId), eq(transactionsTable.userId, req.userId!)))
      .limit(1);

    if (!tx) {
      res.status(404).json({ error: "NotFound", message: "Transaction introuvable." });
      return;
    }

    if (!isApiPaymentMetadata(tx.metadata)) {
      res.status(400).json({
        error: "NotApiPayment",
        message: "L'envoi de notification webhook est uniquement disponible pour les paiements API.",
      });
      return;
    }

    // Fetch user's fallback webhook URL and signing secret version
    const [user] = await db
      .select({
        webhookUrl: usersTable.webhookUrl,
        webhookSecretVersion: usersTable.webhookSecretVersion,
      })
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);

    const webhookUrl = getNotificationUrl(tx.metadata) ?? user?.webhookUrl ?? null;
    if (!webhookUrl) {
      res.status(400).json({
        error: "NoWebhookUrl",
        message: "Aucune URL webhook configurée pour ce paiement API. Ajoutez-en une dans les paramètres de votre compte ou passez notificationUrl lors de l'appel API.",
      });
      return;
    }

    // Build payload
    const payload = {
      event: "transaction.status_update",
      sentAt: new Date().toISOString(),
      data: {
        id: tx.id,
        reference: tx.reference,
        providerReference: tx.providerReference ?? null,
        status: tx.status,
        type: tx.type,
        amount: Number(tx.amount),
        netAmount: Number(tx.netAmount),
        feeAmount: Number(tx.fee),
        feeRate: Number(tx.feeRate ?? 0),
        currency: tx.currency,
        country: tx.country ?? null,
        operator: tx.operator ?? null,
        phone: tx.phone ?? null,
        metadata: serializePublicTransactionMetadata(tx.metadata),
        createdAt: tx.createdAt,
        updatedAt: tx.updatedAt,
      },
    };

    let webhookStatus: number | null = null;
    let webhookError: string | null = null;

    try {
      const webhookSecret = getWebhookSigningSecretForMerchant(
        req.userId!,
        Number(user?.webhookSecretVersion ?? 0),
      );
      if (!webhookSecret) throw new Error("Configuration de signature webhook manquante.");
      const webhookRes = await postSignedWebhook(
        webhookUrl,
        JSON.stringify(payload),
        "transaction.status_update",
        webhookSecret,
      );
      webhookStatus = webhookRes.status;
    } catch (fetchErr: unknown) {
      webhookError = fetchErr instanceof Error ? fetchErr.message : "Échec de la connexion";
    }

    if (webhookError || (webhookStatus !== null && (webhookStatus < 200 || webhookStatus >= 300))) {
      req.log.warn({ txId, webhookStatus, webhookError }, "Webhook notification failed");
      res.status(502).json({
        error: "WebhookFailed",
        message: webhookError
          ? `Impossible d'atteindre votre serveur : ${webhookError}`
          : `Votre serveur a répondu avec le code ${webhookStatus}. Vérifiez votre endpoint.`,
        webhookStatus,
      });
      return;
    }

    req.log.info({ txId, webhookStatus }, "Webhook notification sent");
    res.json({ success: true, message: `Notification envoyée avec succès (HTTP ${webhookStatus}).`, webhookStatus });
  } catch (err: unknown) {
    req.log.error({ err, txId }, "Notify webhook error");
    res.status(500).json({ error: "InternalError", message: "Erreur interne." });
  }
});

export default router;
