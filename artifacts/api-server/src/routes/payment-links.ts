import { Router } from "express";
import { db, pool, pgQuery } from "@workspace/db";
import { transactionsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { authMiddleware, type AuthRequest } from "../middlewares/authMiddleware";
import { publicPaymentRateLimit, publicReadRateLimit } from "../middlewares/rateLimitMiddleware";
import { z } from "zod";
import crypto from "crypto";
import {
  calculateFee,
  calculateFeeWithRate,
  includeTaxInMerchantFee,
  generateReference,
  CURRENCY_MAP,
  type Country,
  type Operator,
} from "../services/feeService";
import {
  callPixPayAirtime,
  getOperatorFlow,
  preservePixPayPhone,
  type PixPayCallParams,
} from "../lib/pixpay";
import {
  getPixPayDocumentedServiceId,
  isPixPayDocumentedRouteImplemented,
} from "../lib/pixpay-catalog";
import {
  initiateDeposit as mavInitDeposit,
  normalizeMaviancePhone,
  getMavianceServiceNumber,
  claimMavianceVerifySlot,
  verifyTx as mavVerifyTx,
  isMavianceSuccess,
  isMavianceFailed,
} from "../lib/maviance";
import { getMavianceIpnUrl } from "../lib/maviance";
import {
  placeOrder as enkapPlaceOrder,
  getOrderStatusByReference as enkapStatusByRef,
  isEnkapSuccess,
  isEnkapFailed,
} from "../lib/enkap";
import { assertIziPayConfigured, createIziDirectCharge, IziPayApiError, USDT_NETWORKS } from "../lib/izichangepay";
import { reconcileIziPayTransaction } from "../lib/izipayReconciliation";
import { finalizeIziPayTransaction, updatePendingIziPayMetadata } from "../lib/izipaySettlement";
import { getDefaultMargin } from "../lib/marginCache";
import { getGlobalOperatorFeeBreakdown, isGlobalOperatorEnabled } from "../lib/globalOperatorFees";
import { parseUserOperatorMargin } from "../lib/userOperatorMargins";
import { initiateDeposit as pawaDeposit, normalizePawaPayPhone, pawaFinalStatus, pawaResultStatus } from "../lib/pawapay";
import { settleProviderTransaction } from "../lib/walletSettlement";
import {
  AccountPeError,
  createAccountPePaymentRequest,
  getAccountPeMethod,
  normalizeAccountPeMobile,
} from "../lib/accountpe";
import {
  getPaydunyaChannel,
  isPaydunyaSoftPayConfigured,
  paydunyaSoftPayRequiresOtp,
  PaydunyaApiError,
} from "../lib/paydunya";
import { startPaydunyaDeposit } from "../lib/paydunyaSettlement";
import {
  createMeSombCollect,
  getMeSombServiceForRoute,
  isMeSombConfigured,
  isMeSombDefinitiveFailure,
  MeSombApiError,
  type MeSombService,
} from "../lib/mesomb";
import { settleMeSombTransaction } from "../lib/mesombSettlement";
import {
  AfribapayApiError,
  createAfribapayPayin,
  getAfribapayRoute,
  getAfribapayTransactionStatus,
  isAfribapayConfigured,
  requestAfribapayWalletOtp,
  type AfribapayTransaction,
} from "../lib/afribapay";
import { settleAfribapayResult } from "../lib/afribapaySettlement";
import { getConfiguredProviderForRoute } from "../lib/providerRouting";
import {
  normalizeCountryOperatorCatalog,
  type CountryOperatorCatalogRow,
} from "../lib/countryOperatorCatalog";
import { getAvailableOperatorMap, toCustomerOperatorAvailability } from "./services";
import { getTransactionMinimum } from "../lib/transactionMinimums";

const router = Router();

// ─── Local helpers (mirrored from transactions.ts) ────────────────────────────

const COUNTRY_MIN_AMOUNTS: Partial<Record<string, number>> = {
  BJ: 500, BF: 500, CM: 500, CD: 500, CG: 500,
  CI: 200, GA: 500, GM: 200, GN: 1000, ML: 500,
  SN: 200, TG: 500,
};

async function getPixPayServiceId(
  operator: string, currency: string, type: "DEPOSIT" | "WITHDRAWAL", country: string
): Promise<number | null> {
  if (!isPixPayDocumentedRouteImplemented(country, operator, type)) return null;
  if (country.toUpperCase() === "GM" && operator.toUpperCase() === "QMONEY" && type === "DEPOSIT") return null;
  if (process.env["PIXPAY_ENV"] !== "production") {
    const documentedTestId = getPixPayDocumentedServiceId(country, operator, type);
    if (documentedTestId !== null) return documentedTestId;
  }
  const r = await pgQuery<{ service_id: number }>(
    `SELECT service_id FROM pixpay_services
     WHERE operator = $1 AND currency = $2 AND type = $3
       AND (country = $4 OR country IS NULL) AND active = true
     ORDER BY (country IS NOT NULL) DESC LIMIT 1`,
    [operator, currency, type, country]
  );
  if (!r.rows.length) return null;
  return r.rows[0].service_id;
}

async function getMavianceServiceId(
  operator: string,
  currency: string,
  type: "DEPOSIT" | "WITHDRAWAL",
  country: string,
): Promise<number | null> {
  const r = await pgQuery<{ service_id: number }>(
    `SELECT service_id FROM maviance_services
     WHERE operator = $1 AND currency = $2 AND type = $3
       AND (country = $4 OR country IS NULL) AND active = true
     ORDER BY (country IS NOT NULL) DESC LIMIT 1`,
    [operator.toUpperCase(), currency.toUpperCase(), type, country.toUpperCase()],
  );
  if (!r.rows.length) return null;
  return r.rows[0].service_id;
}
async function getPawaPayProviderCode(operator: string, currency: string, type: "DEPOSIT" | "WITHDRAWAL", country: string): Promise<string | null> {
  const r = await pgQuery<{ provider_code: string }>(
    `SELECT provider_code FROM pawapay_services WHERE operator=$1 AND currency=$2 AND type=$3 AND country=$4 AND active=true LIMIT 1`,
    [operator.toUpperCase(), currency.toUpperCase(), type, country.toUpperCase()],
  ).catch(() => ({ rows: [] as { provider_code: string }[] }));
  return r.rows[0]?.provider_code ?? null;
}

async function getProviderForRoute(
  country: string,
  operator: string,
  type: "DEPOSIT" | "WITHDRAWAL",
  userId?: number | null,
): Promise<"PIXPAY" | "MAVIANCE" | "PAWAPAY" | "ACCOUNTPE" | "PAYDUNYA" | "MESOMB" | "AFRIBAPAY"> {
  return getConfiguredProviderForRoute(country, operator, type, userId);
}

async function getUserOperatorFeeRate(
  userId: number, country: string, operator: string, type: "DEPOSIT" | "WITHDRAWAL"
): Promise<{ total: number; pixpay: number; margin: number } | undefined> {
  try {
    const [r, provider] = await Promise.all([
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
    const row = r.rows[0];
    const customMargin = row
      ? parseUserOperatorMargin(type === "DEPOSIT" ? row.margin_deposit : row.margin_withdrawal)
      : null;
    const margin = customMargin ?? globalFee.margin;
    return { total: globalFee.providerFee + margin, pixpay: globalFee.providerFee, margin };
  } catch { return undefined; }
}

async function getUserFeeRate(
  userId: number, country: string, operator: string, type: "DEPOSIT"
): Promise<number | undefined> {
  try {
    const r = await pgQuery<{ rate: string }>(
      "SELECT rate FROM user_fees WHERE user_id = $1 AND country = $2 AND operator = $3 AND transaction_type = $4",
      [userId, country, operator, type]
    );
    if (!r.rows.length) return undefined;
    return parseFloat(r.rows[0].rate);
  } catch { return undefined; }
}

// ─── Auth routes ──────────────────────────────────────────────────────────────

// POST /api/payment-links  — create a payment link
router.post("/", authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    title:        z.string().min(1).max(200),
    description:  z.string().max(1000).optional(),
    photoData:    z.string().max(2_000_000).optional(), // base64 data URL
    priceType:    z.enum(["FIXED", "FREE"]),
    priceAmount:  z.number().positive().optional(),
    currency:     z.string().max(10).optional(),
    countries:    z.array(z.string().length(2)).min(1, "Sélectionnez au moins un pays"),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Paramètres invalides" });
    return;
  }

  const { title, description, photoData, priceType, priceAmount, currency, countries } = parse.data;

  if (priceType === "FIXED" && (!priceAmount || !currency)) {
    res.status(400).json({ error: "ValidationError", message: "Montant et devise requis pour un prix fixe" });
    return;
  }

  try {
    const available = toCustomerOperatorAvailability(await getAvailableOperatorMap(req.userId));
    const allowedCountries = new Set(
      Object.entries(available)
        .filter(([, routes]) => routes.deposit.length > 0)
        .map(([code]) => code),
    );
    if (countries.some((country) => !allowedCountries.has(country.toUpperCase()))) {
      res.status(400).json({
        error: "UnsupportedAfribapayCountry",
        message: "Les pays du lien doivent figurer parmi les pays Afribapay actifs pour les dépôts.",
      });
      return;
    }
  } catch (err) {
    req.log.error({ err }, "Afribapay catalogue validation failed for payment-link creation");
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue Afribapay est temporairement indisponible.",
    });
    return;
  }

  // 192 bits of entropy keeps public checkout links resistant to guessing.
  const token = crypto.randomBytes(24).toString("base64url");

  try {
    const ins = await pgQuery(
      `INSERT INTO payment_links (user_id, token, title, description, photo_data, price_type, price_amount, currency, countries)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [req.userId, token, title, description ?? null, photoData ?? null,
       priceType, priceAmount ?? null, currency ?? null, serializeCountries(countries)]
    );
    const r = await pgQuery<{
      id: number; token: string; title: string; description: string | null;
      photo_data: string | null; price_type: string; price_amount: string | null;
      currency: string | null; countries: string; is_active: boolean; created_at: Date;
    }>(
      `SELECT * FROM payment_links WHERE id = $1`,
      [ins.insertId]
    );
    res.status(201).json(formatLink(r.rows[0]));
  } catch (err) {
    req.log.error({ err }, "Error creating payment link");
    res.status(500).json({ error: "InternalError", message: "Erreur lors de la création du lien" });
  }
});

// GET /api/payment-links  — list my links (with stats)
router.get("/", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const r = await pgQuery(
      `SELECT pl.*,
         SUM(CASE WHEN t.status != 'FAILED' THEN 1 ELSE 0 END) AS transaction_count,
         SUM(CASE WHEN t.status = 'FAILED' THEN 1 ELSE 0 END) AS rejected_count,
         COALESCE(SUM(CASE WHEN t.status IN ('COMPLETED','SUCCESS') THEN CAST(t.net_amount AS DECIMAL(30,10)) ELSE 0 END), 0) AS total_collected
       FROM payment_links pl
       LEFT JOIN transactions t ON CAST(t.metadata->>'paymentLinkId' AS INTEGER) = pl.id
       WHERE pl.user_id = $1
       GROUP BY pl.id
       ORDER BY pl.created_at DESC`,
      [req.userId]
    );
    res.json(r.rows.map(formatLink));
  } catch (err) {
    req.log.error({ err }, "Error listing payment links");
    res.status(500).json({ error: "InternalError", message: "Erreur serveur" });
  }
});

// GET /api/payment-links/:id/stats — detailed stats for one link
router.get("/:id/stats", authMiddleware, async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid ID" }); return; }
  try {
    const r = await pgQuery(
      `SELECT pl.click_count,
         SUM(CASE WHEN t.status != 'FAILED' THEN 1 ELSE 0 END) AS transaction_count,
         SUM(CASE WHEN t.status = 'FAILED' THEN 1 ELSE 0 END) AS rejected_count,
         COALESCE(SUM(CASE WHEN t.status IN ('COMPLETED','SUCCESS') THEN CAST(t.net_amount AS DECIMAL(30,10)) ELSE 0 END), 0) AS total_collected,
         pl.currency
       FROM payment_links pl
       LEFT JOIN transactions t ON CAST(t.metadata->>'paymentLinkId' AS INTEGER) = pl.id
       WHERE pl.id = $1 AND pl.user_id = $2
       GROUP BY pl.id, pl.click_count, pl.currency`,
      [id, req.userId]
    );
    if (!r.rows.length) { res.status(404).json({ error: "NotFound" }); return; }
    const row = r.rows[0];
    res.json({
      clickCount:       parseInt(row.click_count) || 0,
      transactionCount: parseInt(row.transaction_count) || 0,
      rejectedCount:    parseInt(row.rejected_count) || 0,
      totalCollected:   parseFloat(row.total_collected) || 0,
      currency:         row.currency,
    });
  } catch (err) {
    req.log.error({ err }, "Error fetching link stats");
    res.status(500).json({ error: "InternalError", message: "Erreur serveur" });
  }
});

// PUT /api/payment-links/:id — update a link
router.put("/:id", authMiddleware, async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid ID" }); return; }

  const schema = z.object({
    title:        z.string().min(1).max(200),
    description:  z.string().max(1000).optional(),
    photoData:    z.string().max(2_000_000).optional().nullable(),
    priceType:    z.enum(["FIXED", "FREE"]),
    priceAmount:  z.number().positive().optional(),
    currency:     z.string().max(10).optional(),
    countries:    z.array(z.string().length(2)).min(1),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message });
    return;
  }
  const { title, description, photoData, priceType, priceAmount, currency, countries } = parse.data;
  try {
    const existing = await pgQuery(
      "SELECT id FROM payment_links WHERE id = $1 AND user_id = $2",
      [id, req.userId],
    );
    if (!existing.rows.length) {
      res.status(404).json({ error: "NotFound" });
      return;
    }
    const available = toCustomerOperatorAvailability(await getAvailableOperatorMap(req.userId));
    const allowedCountries = new Set(
      Object.entries(available)
        .filter(([, routes]) => routes.deposit.length > 0)
        .map(([code]) => code),
    );
    if (countries.some((country) => !allowedCountries.has(country.toUpperCase()))) {
      res.status(400).json({
        error: "UnsupportedAfribapayCountry",
        message: "Les pays du lien doivent figurer parmi les pays Afribapay actifs pour les dépôts.",
      });
      return;
    }
    await pgQuery(
      `UPDATE payment_links
       SET title=$3, description=$4, photo_data=$5, price_type=$6, price_amount=$7, currency=$8,
           countries=$9, updated_at=NOW()
       WHERE id=$1 AND user_id=$2`,
      [id, req.userId, title, description ?? null, photoData ?? null,
       priceType, priceAmount ?? null, currency ?? null, serializeCountries(countries)]
    );
    const r = await pgQuery(
      `SELECT * FROM payment_links WHERE id = $1 AND user_id = $2`,
      [id, req.userId]
    );
    if (!r.rows.length) { res.status(404).json({ error: "NotFound" }); return; }
    res.json(formatLink(r.rows[0]));
  } catch (err) {
    req.log.error({ err }, "Error updating payment link");
    res.status(500).json({ error: "InternalError", message: "Erreur serveur" });
  }
});

// DELETE /api/payment-links/:id — delete a link
router.delete("/:id", authMiddleware, async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id), 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid ID" }); return; }
  try {
    const r = await pgQuery(
      "DELETE FROM payment_links WHERE id = $1 AND user_id = $2",
      [id, req.userId]
    );
    if (!r.affectedRows) { res.status(404).json({ error: "NotFound" }); return; }
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Error deleting payment link");
    res.status(500).json({ error: "InternalError", message: "Erreur serveur" });
  }
});

// ─── Public routes ────────────────────────────────────────────────────────────

// GET /api/pl/:token  — public: get link details for the payment page
router.get("/public/:token", publicReadRateLimit, async (req, res) => {
  const { token } = req.params;
  try {
    // Increment click counter (fire-and-forget)
    pgQuery("UPDATE payment_links SET click_count = click_count + 1 WHERE token = $1", [token]).catch(() => {});

    const r = await pgQuery(
      `SELECT pl.id, pl.token, pl.title, pl.description, pl.photo_data, pl.price_type,
              pl.price_amount, pl.currency, pl.countries, u.name AS merchant_name
       FROM payment_links pl
       INNER JOIN users u ON u.id = pl.user_id
       WHERE pl.token = $1 AND pl.is_active = true`,
      [token]
    );
    if (!r.rows.length) {
      res.status(404).json({ error: "NotFound", message: "Lien de paiement introuvable ou expiré" });
      return;
    }
    const row = r.rows[0];
    const catalogResult = await pgQuery<CountryOperatorCatalogRow>(
      `SELECT
        country_code AS code,
        country_name AS name,
        flag,
        dial_code AS "dialCode",
        currency,
        minimum_amount AS "minAmount",
        sort_order AS "sortOrder",
        operators
      FROM country_operator_catalog
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, country_code ASC`,
    );
    const allowedCountries = parseCountries(row.countries);
    const countryCatalog = normalizeCountryOperatorCatalog(catalogResult.rows)
      .filter((country) => !allowedCountries.length || allowedCountries.includes(country.code));
    res.json({
      token: row.token,
      title: row.title,
      description: row.description,
      photoData: row.photo_data,
      priceType: row.price_type,
      priceAmount: row.price_amount ? parseFloat(row.price_amount) : null,
      currency: row.currency,
      countries: allowedCountries,
      countryCatalog,
      merchantName: String(row.merchant_name ?? "").trim() || null,
      merchantFirstName: String(row.merchant_name ?? "").trim().split(/\s+/)[0] || null,
    });
  } catch (err) {
    res.status(500).json({ error: "InternalError", message: "Erreur serveur" });
  }
});

router.get("/public/:token/operators", publicReadRateLimit, async (req, res) => {
  try {
    const linkResult = await pgQuery<{
      user_id: number;
      countries: string;
      is_active: boolean | number;
    }>(
      "SELECT user_id, countries, is_active FROM payment_links WHERE token = $1",
      [req.params.token],
    );
    const link = linkResult.rows[0];
    if (!link || !link.is_active) {
      res.status(404).json({ error: "NotFound", message: "Lien de paiement introuvable ou expiré." });
      return;
    }
    const allowedCountries = parseCountries(link.countries);
    const accountAvailability = toCustomerOperatorAvailability(
      await getAvailableOperatorMap(link.user_id),
    );
    const available = allowedCountries.length
      ? Object.fromEntries(Object.entries(accountAvailability).filter(([country]) => allowedCountries.includes(country)))
      : accountAvailability;
    res.json({ available });
  } catch (err) {
    req.log.error({ err }, "Payment link operator availability error");
    res.status(500).json({ error: "InternalError", message: "Impossible de charger les moyens de paiement." });
  }
});

// Provider-neutral OTP alias for public payment links; retain the old path for existing clients.
const handlePublicPaymentLinkOtp = async (req: import("express").Request, res: import("express").Response) => {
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

  const linkResult = await pgQuery<{
    id: number;
    user_id: number;
    price_type: string;
    price_amount: string | null;
    countries: string;
    is_active: boolean | number;
  }>(
    "SELECT id, user_id, price_type, price_amount, countries, is_active FROM payment_links WHERE token = $1",
    [req.params.token],
  );
  const link = linkResult.rows[0];
  if (!link || !link.is_active) {
    res.status(404).json({ error: "NotFound", message: "Lien de paiement introuvable ou expiré." });
    return;
  }
  if (!parseCountries(link.countries).includes(parsed.data.country) && parseCountries(link.countries).length > 0) {
    res.status(400).json({ error: "CountryNotAllowed", message: "Ce pays n’est pas accepté pour ce lien." });
    return;
  }
  if (link.price_type === "FIXED" && link.price_amount &&
    Math.abs(parsed.data.amount - Number(link.price_amount)) > 1) {
    res.status(400).json({ error: "InvalidAmount", message: "Le montant ne correspond pas à ce lien." });
    return;
  }
  if (await getProviderForRoute(parsed.data.country, parsed.data.operator, "DEPOSIT", link.user_id) !== "AFRIBAPAY") {
    res.status(409).json({ error: "OtpNotAvailable", message: "L’envoi d’un code par API n’est pas disponible pour cette route." });
    return;
  }
  if (!isAfribapayConfigured("DEPOSIT")) {
    res.status(503).json({ error: "OtpServiceUnavailable", message: "Le service d’envoi de code est temporairement indisponible." });
    return;
  }
  const currency = CURRENCY_MAP[parsed.data.country.toUpperCase() as Country];
  if (!currency) {
    res.status(400).json({ error: "UnsupportedCountry", message: "Ce pays n’est pas pris en charge." });
    return;
  }
  const minimumAmount = await getTransactionMinimum(currency, "DEPOSIT");
  if (parsed.data.amount < minimumAmount) {
    res.status(400).json({
      error: "AmountTooLow",
      message: `Le montant minimum de dépôt est de ${minimumAmount.toLocaleString("fr-FR")} ${currency}.`,
    });
    return;
  }

  try {
    const route = await getAfribapayRoute(parsed.data.country, parsed.data.operator, currency, "DEPOSIT");
    if (!route?.otpRequired || route.otpMode !== "API") {
      res.status(400).json({ error: "OtpNotRequired", message: "Cette route ne demande pas l’envoi d’un code par API." });
      return;
    }
    await requestAfribapayWalletOtp({
      country: parsed.data.country,
      operator: parsed.data.operator,
      phoneNumber: parsed.data.phone,
      amount: parsed.data.amount,
      currency,
    });
    res.status(202).json({ success: true, sent: true, message: "Le code de validation a été envoyé au numéro fourni." });
  } catch {
    req.log?.warn(
      { country: parsed.data.country, operator: parsed.data.operator },
      "Payment-link OTP request failed",
    );
    res.status(502).json({
      error: "OtpRequestFailed",
      message: "Impossible d’envoyer le code de validation. Vérifiez le numéro et réessayez.",
    });
  }
};

router.post("/public/:token/otp", publicPaymentRateLimit, handlePublicPaymentLinkOtp);
router.post("/public/:token/afribapay/otp", publicPaymentRateLimit, handlePublicPaymentLinkOtp);

// POST /api/pl/:token/pay — public: client pays via a payment link
router.post("/public/:token/pay", publicPaymentRateLimit, async (req, res) => {
  const schema = z.object({
    amount:   z.number().min(1),
    country:  z.string().min(2),
    operator: z.string().min(2),
    phone:    z.string().min(6),
    customerName: z.string().trim().min(1).max(50),
    email:    z.string().email(),
    feeBearer: z.enum(["SENDER", "RECIPIENT"]).default("RECIPIENT"),
    omOtp:    z.string().optional(),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Paramètres invalides" });
    return;
  }

  const { token } = req.params;
  const { amount, country, operator, phone, customerName, email, feeBearer, omOtp } = parse.data;

  // Load the payment link + merchant user
  const linkRes = await pgQuery<{
    id: number; user_id: number; title: string; price_type: string; price_amount: string | null;
    currency: string | null; countries: string; is_active: boolean | number;
  }>(
    "SELECT id, user_id, title, price_type, price_amount, currency, countries, is_active FROM payment_links WHERE token = $1",
    [token]
  );
  if (!linkRes.rows.length || !linkRes.rows[0].is_active) {
    res.status(404).json({ error: "NotFound", message: "Lien de paiement introuvable ou expiré" });
    return;
  }

  const link = linkRes.rows[0];
  const merchantId = link.user_id;
  const linkCountries = parseCountries(link.countries);

  // Validate country is in the allowed list
  if (linkCountries.length > 0 && !linkCountries.includes(country)) {
    res.status(400).json({ error: "CountryNotAllowed", message: "Ce pays n'est pas accepté pour ce lien de paiement" });
    return;
  }

  // If fixed price, enforce the amount
  if (link.price_type === "FIXED" && link.price_amount) {
    const fixedAmount = parseFloat(link.price_amount);
    if (Math.abs(amount - fixedAmount) > 1) {
      res.status(400).json({ error: "InvalidAmount", message: `Le montant doit être exactement ${fixedAmount}` });
      return;
    }
  }

  const currency = CURRENCY_MAP[country as Country];
  if (!currency) {
    res.status(400).json({ error: "InvalidCountry", message: "Pays non supporté" });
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
  let afribaCatalogRoute: Awaited<ReturnType<typeof getAfribapayRoute>>;
  try {
    afribaCatalogRoute = await getAfribapayRoute(country, operator, currency, "DEPOSIT");
  } catch (error) {
    req.log?.error({ err: error, country, operator }, "Afribapay catalogue validation failed for payment-link pay-in");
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
  if (!await isGlobalOperatorEnabled(country, operator)) {
    res.status(503).json({ error: "OperatorDisabled", message: "Cet opérateur est temporairement indisponible." });
    return;
  }

  const provider = await getProviderForRoute(country, operator, "DEPOSIT", merchantId);
  const documentedFlow = getOperatorFlow(operator, country);
  const flow = provider === "PIXPAY" ? documentedFlow : "STANDARD";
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
      message: "MeSomb n’est pas configuré pour les paiements par lien.",
    });
    return;
  }
  if (provider === "AFRIBAPAY" && !isAfribapayConfigured("DEPOSIT")) {
    res.status(503).json({
      error: "ProviderNotConfigured",
      message: "Afribapay n’est pas configuré pour les paiements par lien.",
    });
    return;
  }
  const afribaRoute = provider === "AFRIBAPAY" ? afribaCatalogRoute : null;
  if (provider === "AFRIBAPAY" &&
      (!afribaRoute || !afribaRoute.supportsPayin || afribaRoute.taxRatePercent === null)) {
    res.status(503).json({
      error: "ServiceNotAvailable",
      message: "L’opérateur est temporairement indisponible.",
    });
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
      message: "Un code de validation est requis. Suivez les instructions affichées pour ce pays et cet opérateur.",
    });
    return;
  }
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
    res.status(503).json({
      error: "ServiceNotAvailable",
      message: `Le paiement via ${operator} (${currency}) n'est pas disponible pour ${provider}.`,
    });
    return;
  }

  // Compute fee using merchant's fee configuration
  const opBreakdown = await getUserOperatorFeeRate(merchantId, country, operator, "DEPOSIT");
  const legacyRate = opBreakdown !== undefined ? undefined : await getUserFeeRate(merchantId, country, operator, "DEPOSIT");
  const userRate = opBreakdown?.total ?? legacyRate;
  const baseFeeBreakdown = userRate !== undefined
    ? calculateFeeWithRate(amount, country as Country, operator as Operator, "DEPOSIT", userRate)
    : calculateFee(amount, country as Country, operator as Operator, "DEPOSIT");
  const feeBreakdown = provider === "AFRIBAPAY"
    ? includeTaxInMerchantFee(baseFeeBreakdown, "DEPOSIT", afribaRoute!.taxRatePercent!)
    : baseFeeBreakdown;

  const feeAmt = feeBreakdown.feeAmount;
  const providerAmount  = feeBearer === "SENDER" ? amount + feeAmt : amount;
  const walletNetAmount = feeBearer === "SENDER" ? amount          : Math.max(amount - feeAmt, 0);

  const reference = generateReference();
  const yookpayMarginAmount = Math.round(amount * (opBreakdown?.margin ?? await getDefaultMargin()));

  try {
    // Create transaction in merchant's wallet
    const txIns = await pgQuery(
      `INSERT INTO transactions (user_id, type, status, amount, fee, net_amount, currency, country, operator, phone, reference, fee_rate, yookpay_margin, metadata)
       VALUES ($1, 'DEPOSIT', 'PENDING', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [merchantId, amount.toString(), feeAmt.toString(), walletNetAmount.toString(),
       currency, country, operator, phone, reference,
       feeBreakdown.feeRate.toString(), yookpayMarginAmount.toString(),
       JSON.stringify({
         initiatedAt: new Date().toISOString(),
         feeBearer,
         provider,
         providerAmount,
         paymentLinkId: link.id,
         paymentLinkToken: token,
         paymentLinkTitle: link.title,
          customerName,
          customerEmail: email,
       })]
    );
    const txSel = await pgQuery<{ id: number; status: string; currency: string; amount: string }>(
      `SELECT id, status, currency, amount FROM transactions WHERE id = $1`,
      [txIns.insertId]
    );
    const tx = txSel.rows[0];

    if (provider === "AFRIBAPAY" && afribaRoute) {
      const [fullTx] = await db.select().from(transactionsTable)
        .where(eq(transactionsTable.id, tx.id))
        .limit(1);
      if (!fullTx) throw new Error("YookPay payment-link transaction was not found.");
      const afribapayMetadata = {
        ...((fullTx.metadata as Record<string, unknown> | null) ?? {}),
        provider: "AFRIBAPAY",
        afribapayOrderId: reference,
        afribapayOperatorCode: afribaRoute.providerCode,
        afribapayInitiatedAt: new Date().toISOString(),
      };
      await db.update(transactionsTable)
        .set({ metadata: afribapayMetadata, updatedAt: new Date() })
        .where(eq(transactionsTable.id, fullTx.id));

      const configuredPaymentPageBaseUrl = process.env["YOOKLINK_BASE_URL"]?.trim();
      const paymentPageBaseUrl = configuredPaymentPageBaseUrl ||
        (process.env.NODE_ENV === "production"
          ? "https://pay.yookpay.com"
          : process.env["APP_URL"] ?? `https://${process.env["REPLIT_DOMAINS"]?.split(",")[0] ?? "localhost:5000"}`);
      const paymentReturnUrl =
        `${paymentPageBaseUrl.replace(/\/+$/, "")}/pay/${encodeURIComponent(String(token))}?tx=${tx.id}`;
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
          returnUrl: paymentReturnUrl,
          cancelUrl: paymentReturnUrl,
        });
      } catch (error) {
        req.log?.warn(
          {
            transactionId: tx.id,
            statusCode: error instanceof AfribapayApiError ? error.statusCode : null,
            requestId: error instanceof AfribapayApiError ? error.requestId : undefined,
          },
          "Afribapay payment-link request outcome is being reconciled",
        );
        try {
          result = await getAfribapayTransactionStatus({ orderId: reference });
        } catch {
          // Keep the transaction pending; a timeout or HTTP error is not a final failure.
        }
      }

      if (result) {
        try {
          await settleAfribapayResult({ ...fullTx, metadata: afribapayMetadata }, result);
        } catch (error) {
          req.log?.error({ transactionId: tx.id, err: error }, "Afribapay payment-link result did not match");
          result = null;
        }
      }
      const [currentTx] = await db.select().from(transactionsTable)
        .where(eq(transactionsTable.id, tx.id))
        .limit(1);
      const status = currentTx?.status ?? "PENDING";
      const paymentLink = result?.provider_link ?? result?.payment_link ?? undefined;
      res.status(status === "PENDING" ? 202 : 201).json({
        transaction: { id: tx.id, amount: Number(tx.amount), currency: tx.currency, status },
        provider: "AFRIBAPAY",
        pending: status === "PENDING",
        ...(paymentLink ? { paymentLink } : {}),
        message: status === "PENDING"
          ? "Validez le paiement sur votre téléphone ou le lien Afribapay. Le statut sera confirmé automatiquement."
          : "Paiement confirmé par Afribapay.",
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
          customer: { name: customerName, email },
        });
        const providerTransaction = result.transaction;
        const metadata = {
          provider: "MESOMB",
          mesombStatus: String(providerTransaction?.status ?? result.status ?? "PENDING").toUpperCase(),
          mesombInitiatedAt: new Date().toISOString(),
        };
        await pgQuery(
          `UPDATE transactions
           SET provider_reference=$1,
               metadata=COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
               updated_at=NOW()
           WHERE id=$3 AND status='PENDING'`,
          [providerTransaction?.pk ?? null, JSON.stringify(metadata), tx.id],
        );
        const [fullTx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, tx.id))
          .limit(1);
        let settlement: Awaited<ReturnType<typeof settleMeSombTransaction>> | null = null;
        if (providerTransaction && fullTx) {
          try {
            settlement = await settleMeSombTransaction(fullTx, {
              ...providerTransaction,
              status: providerTransaction.status ?? result.status,
            });
          } catch {
            req.log.warn({ reference, transactionId: tx.id }, "MeSomb payment-link response could not be verified; keeping transaction pending");
          }
        } else if (!providerTransaction && result.success === false) {
          await pgQuery("UPDATE transactions SET status='FAILED', updated_at=NOW() WHERE id=$1 AND status='PENDING'", [tx.id]);
          res.status(422).json({
            error: "ProviderFailed",
            message: "MeSomb a refusé le paiement par lien.",
          });
          return;
        }
        const [currentTx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, tx.id))
          .limit(1);
        if (settlement?.state === "SETTLED" && settlement.status === "FAILED") {
          res.status(422).json({
            error: "ProviderFailed",
            message: "MeSomb n’a pas confirmé le paiement par lien.",
            transaction: { id: tx.id, amount: Number(tx.amount), currency: tx.currency, status: "FAILED" },
          });
          return;
        }
        res.status(settlement?.state === "SETTLED" ? 201 : 202).json({
          transaction: {
            id: tx.id,
            amount: Number(tx.amount),
            currency: tx.currency,
            status: currentTx?.status ?? "PENDING",
          },
          provider: "MESOMB",
          pending: settlement?.state !== "SETTLED",
          message: settlement?.state === "SETTLED"
            ? "Paiement confirmé par MeSomb."
            : "Validez le paiement sur votre téléphone. MeSomb confirmera le résultat.",
        });
      } catch (error) {
        const definitive = isMeSombDefinitiveFailure(error);
        const errorCode = error instanceof MeSombApiError ? error.code ?? "REQUEST_FAILED" : "REQUEST_FAILED";
        await pgQuery(
          `UPDATE transactions
           SET status=$1,
               metadata=COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
               updated_at=NOW()
           WHERE id=$3 AND status='PENDING'`,
          [
            definitive ? "FAILED" : "PENDING",
            JSON.stringify({
              provider: "MESOMB",
              ...(definitive ? { mesombErrorCode: errorCode } : { mesombTransportErrorCode: errorCode }),
            }),
            tx.id,
          ],
        );
        req.log.warn({ reference, transactionId: tx.id, errorCode }, "MeSomb payment-link request did not return a verified result");
        res.status(definitive ? 422 : 202).json({
          error: definitive ? "ProviderFailed" : undefined,
          transaction: { id: tx.id, amount: Number(tx.amount), currency: tx.currency, status: definitive ? "FAILED" : "PENDING" },
          provider: "MESOMB",
          pending: !definitive,
          message: definitive
            ? "MeSomb a refusé le paiement par lien."
            : "La demande a été envoyée, mais sa réponse doit encore être vérifiée.",
        });
      }
      return;
    }

    if (provider === "ACCOUNTPE") {
      try {
        if (!accountPeMethod) {
          throw new AccountPeError("AccountPe ne propose pas cet opérateur dans ce pays.", 503, "SERVICE_NOT_AVAILABLE");
        }
        const result = await createAccountPePaymentRequest({
          country_code: country,
          name: customerName,
          email,
          mobile: normalizeAccountPeMobile(phone, country, accountPeMethod),
          transaction_id: reference,
          amount: providerAmount,
          payment_method: accountPeMethod.payment_method,
          description: link.title || `Paiement YookPay ${reference}`,
          om_otp: omOtp,
        });
        const accountPeReference = result.data?.id ?? result.data?.swychr_reference;
        await pgQuery(
          `UPDATE transactions
           SET provider_reference=$1,
               metadata=COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
               updated_at=NOW()
           WHERE id=$3 AND status='PENDING'`,
          [
            accountPeReference == null ? null : String(accountPeReference),
            JSON.stringify({
              provider: "ACCOUNTPE",
              accountPeTransactionId: result.data?.transaction_id ?? reference,
              accountPeStatus: result.data?.status ?? 0,
              accountPeCheckoutUrl: result.payment_link ?? null,
            }),
            tx.id,
          ],
        );
        res.status(201).json({
          transaction: { id: tx.id, amount: parseFloat(tx.amount), currency: tx.currency, status: "PENDING" },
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
        await pgQuery(
          `UPDATE transactions
           SET status='FAILED',
               metadata=COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
               updated_at=NOW()
           WHERE id=$2`,
          [JSON.stringify({ provider: "ACCOUNTPE", accountPeError: message }), tx.id],
        );
        req.log.error({ err, reference, transactionId: tx.id }, "AccountPe payment-link request failed");
        res.status(err instanceof AccountPeError && err.status === 503 ? 503 : 502).json({
          error: "ProviderError",
          message,
        });
        return;
      }
    }

    if (provider === "PAYDUNYA") {
      try {
        const [fullTx] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1);
        if (!fullTx) throw new Error("La transaction YookLink n’a pas été retrouvée.");
        const result = await startPaydunyaDeposit(fullTx, {
          otp: omOtp,
          customer: { name: customerName, email },
        });
        const [updatedTx] = await db.select().from(transactionsTable).where(eq(transactionsTable.id, tx.id)).limit(1);
        res.status(result.state === "SETTLED" ? 201 : 202).json({
          transaction: {
            id: tx.id,
            amount: parseFloat(tx.amount),
            currency: tx.currency,
            status: updatedTx?.status ?? (result.status ?? "PENDING"),
          },
          provider: "PAYDUNYA",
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
        await pgQuery(
          `UPDATE transactions
           SET status='FAILED',
               metadata=COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
               updated_at=NOW()
           WHERE id=$2 AND status='PENDING' AND provider_reference IS NULL`,
          [JSON.stringify({ paydunyaErrorCode: code }), tx.id],
        );
        req.log.error({ errorCode: code, reference, transactionId: tx.id }, "PayDunya payment-link request failed");
        res.status(error instanceof PaydunyaApiError ? error.status ?? 502 : 502).json({
          error: "ProviderError",
          message: error instanceof Error ? error.message : "La demande de paiement PayDunya a échoué.",
        });
      }
      return;
    }

    if (provider === "PAWAPAY") {
      const pawaId = crypto.randomUUID();
      await pgQuery("UPDATE transactions SET provider_reference=$1, updated_at=NOW() WHERE id=$2 AND status='PENDING'", [pawaId, tx.id]);
      try {
        const result = await pawaDeposit({ amount: providerAmount, currency, phone: normalizePawaPayPhone(phone, country), provider: String(serviceId), depositId: pawaId });
        const state = pawaResultStatus(result); const final = state.status.toUpperCase() === "REJECTED" ? "FAILED" : pawaFinalStatus(state.status);
        await pgQuery(`UPDATE transactions SET provider_reference=$1, metadata=COALESCE(metadata, '{}'::jsonb) || $2::jsonb, updated_at=NOW() WHERE id=$3 AND status='PENDING'`,
          [state.depositId ?? pawaId, JSON.stringify({ pawaStatus: state.status, pawaFailureCode: state.failureReason?.failureCode }), tx.id]);
        if (final) await settleProviderTransaction(tx.id, final);
        if (final === "FAILED") { res.status(422).json({ error: "PawaPayError", message: state.failureReason?.failureMessage ?? "Paiement refusé" }); return; }
        res.status(201).json({ transaction: { id: tx.id, amount: parseFloat(tx.amount), currency: tx.currency, status: "PENDING" }, provider: "PAWAPAY", pending: true, message: "Validez le paiement Mobile Money sur votre téléphone." }); return;
      } catch (err) { await pgQuery("UPDATE transactions SET metadata=COALESCE(metadata, '{}'::jsonb) || $1::jsonb, updated_at=NOW() WHERE id=$2 AND status='PENDING'", [JSON.stringify({ pawaTransportError: err instanceof Error ? err.message : "pawaPay unavailable" }), tx.id]); res.status(202).json({ transaction: { id: tx.id, amount: parseFloat(tx.amount), currency: tx.currency, status: "PENDING" }, provider: "PAWAPAY", pending: true, message: "Paiement en cours de réconciliation." }); return; }
    }
    if (provider === "MAVIANCE") {
      let mavResult: Awaited<ReturnType<typeof mavInitDeposit>>;
      try {
        mavResult = await mavInitDeposit({
          serviceId: serviceId as number,
          amount: providerAmount,
          currency,
          phone: normalizeMaviancePhone(phone, country),
          serviceNumber: getMavianceServiceNumber(country, operator, phone),
          trid: reference,
        });
      } catch (err) {
        await pgQuery(
          `UPDATE transactions
           SET status = 'FAILED',
               metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
               updated_at = NOW()
           WHERE id = $2`,
          [
            JSON.stringify({
              providerError: err instanceof Error ? err.message : String(err),
            }),
            tx.id,
          ],
        );
        res.status(502).json({
          error: "MavianceError",
          message: err instanceof Error ? err.message : "Erreur lors de la connexion à Maviance",
        });
        return;
      }
      const immediatelyFailed = isMavianceFailed(mavResult.collect.status);
      await pgQuery(
        `UPDATE transactions
         SET provider_reference = $1, status = $2,
             metadata = COALESCE(metadata, '{}'::jsonb) || $3::jsonb, updated_at = NOW()
         WHERE id = $4`,
        [
          mavResult.payToken,
          immediatelyFailed ? "FAILED" : "PENDING",
          JSON.stringify({
            mavQuoteId: mavResult.quote.quoteId,
            mavCollectStatus: mavResult.collect.status,
             mavInitiatedAt: new Date().toISOString(),
          }),
          tx.id,
        ],
      );
      if (immediatelyFailed) {
        res.status(422).json({
          error: "MavianceError",
          message: mavResult.collect.message ?? "Transaction échouée côté Maviance",
        });
        return;
      }
      res.status(201).json({
        transaction: { id: tx.id, amount: parseFloat(tx.amount), currency: tx.currency, status: "PENDING" },
        provider: "MAVIANCE",
        flow,
        pending: true,
        message: "Validez le paiement Mobile Money sur votre téléphone.",
      });
      return;
    }

    const pixParams: PixPayCallParams = {
      currency,
      serviceId: serviceId as number,
      amount: providerAmount,
      phone: preservePixPayPhone(phone),
      customData: reference,
      omOtp,
    };

    const pixResult = await callPixPayAirtime(pixParams);
    const pixTxId = pixResult.pixTransactionId;

    const finalStatus = pixResult.state.toUpperCase();
    if (finalStatus === "FAILED" || finalStatus === "REJECTED") {
      await pgQuery("UPDATE transactions SET status = 'FAILED' WHERE id = $1", [tx.id]);
      res.status(400).json({ error: "PixPayError", message: pixResult?.message ?? "Transaction échouée côté opérateur" });
      return;
    }

    if (pixTxId) {
      await pgQuery("UPDATE transactions SET pix_transaction_id = $1 WHERE id = $2", [String(pixTxId), tx.id]);
    }

    const pending = finalStatus !== "SUCCESS" && finalStatus !== "FAILED";
    const smsLink = pixResult.smsLink;

    res.status(201).json({
      transaction: { id: tx.id, amount: parseFloat(tx.amount), currency: tx.currency, status: tx.status },
      provider: "PIXPAY",
      flow,
      smsLink,
      pending,
      message: pending
        ? "Votre paiement est en cours de traitement. Veuillez approuver sur votre téléphone."
        : "Paiement initié avec succès.",
    });
  } catch (err: any) {
    const code = err && typeof err === "object" && "code" in err ? String(err.code) : "UNKNOWN";
    req.log.error({ code }, "Payment-link mobile payment initialization failed");
    res.status(500).json({
      error: "InternalError",
      message: "Impossible de confirmer le statut du paiement. Vérifiez votre compte avant de réessayer.",
    });
  }
});

// POST /api/payment-links/public/:token/pay-card — public: card payment via Maviance e-nkap
router.post("/public/:token/pay-card", publicPaymentRateLimit, async (req, res) => {
  const schema = z.object({
    amount:       z.number().min(1),
    country:      z.string().min(2),
    customerName: z.string().trim().min(1).max(50),
    email:        z.string().email(),
    phone:        z.string().optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Paramètres invalides" });
    return;
  }

  const { token } = req.params;
  const { amount, country, customerName, email, phone } = parse.data;

  const linkRes = await pgQuery<{
    id: number; user_id: number; title: string; price_type: string; price_amount: string | null;
    currency: string | null; countries: string; is_active: boolean | number;
  }>(
    "SELECT id, user_id, title, price_type, price_amount, currency, countries, is_active FROM payment_links WHERE token = $1",
    [token]
  );
  if (!linkRes.rows.length || !linkRes.rows[0].is_active) {
    res.status(404).json({ error: "NotFound", message: "Lien de paiement introuvable ou expiré" });
    return;
  }
  const link = linkRes.rows[0];
  const merchantId = link.user_id;
  const permittedCountries = parseCountries(link.countries);
  if (permittedCountries.length > 0 && !permittedCountries.includes(country.toUpperCase())) {
    res.status(400).json({
      error: "CountryNotAllowed",
      message: "Ce pays ne fait pas partie des pays Afribapay autorisés sur ce lien.",
    });
    return;
  }
  try {
    const availability = toCustomerOperatorAvailability(await getAvailableOperatorMap(merchantId));
    if (!availability[country.toUpperCase()]?.deposit.length) {
      res.status(400).json({
        error: "UnsupportedAfribapayCountry",
        message: "Ce pays ne fait plus partie du catalogue Afribapay actif pour ce compte.",
      });
      return;
    }
  } catch (error) {
    req.log.error({ err: error, country }, "Afribapay country validation failed for payment-link card payment");
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue Afribapay est temporairement indisponible.",
    });
    return;
  }
  if (link.price_type === "FIXED" && link.price_amount) {
    const fixedAmount = parseFloat(link.price_amount);
    if (amount !== fixedAmount) {
      res.status(400).json({ error: "InvalidAmount", message: `Le montant doit être exactement ${fixedAmount}` });
      return;
    }
  }
  const currency = CURRENCY_MAP[country as Country];
  if (!currency) {
    res.status(400).json({ error: "InvalidCountry", message: "Pays non supporté" });
    return;
  }
  const configuredMinimum = await getTransactionMinimum(currency, "DEPOSIT");
  const cardMinimum = Math.max(100, configuredMinimum);
  if (amount < cardMinimum) {
    res.status(400).json({
      error: "AmountTooLow",
      message: `Le montant minimum par carte est de ${cardMinimum.toLocaleString("fr-FR")} ${currency}`,
    });
    return;
  }
  // e-nkap card collection only supports these currencies
  const ENKAP_CARD_CURRENCIES = ["XAF", "NGN", "USD", "EUR", "GBP", "CAD"];
  if (!ENKAP_CARD_CURRENCIES.includes(currency)) {
    res.status(400).json({ error: "CurrencyNotSupported", message: `Le paiement par carte n'est pas disponible en ${currency}` });
    return;
  }
  // For fixed-price links, the charge currency must match the link's currency
  if (link.price_type === "FIXED" && link.currency && link.currency !== currency) {
    res.status(400).json({ error: "CurrencyMismatch", message: `Ce lien est facturé en ${link.currency} — choisissez un pays correspondant` });
    return;
  }
  const defMargin = await getDefaultMargin();
  const feeAmt = Math.round(amount * defMargin);
  const walletNetAmount = Math.max(amount - feeAmt, 0);
  const reference = generateReference();

  try {
    const txIns = await pgQuery(
      `INSERT INTO transactions (user_id, type, status, amount, fee, net_amount, currency, country, operator, phone, reference, fee_rate, yookpay_margin, metadata)
       VALUES ($1, 'DEPOSIT', 'PENDING', $2, $3, $4, $5, $6, 'CARD', $7, $8, $9, $10, $11)
       RETURNING id`,
      [merchantId, amount.toString(), feeAmt.toString(), walletNetAmount.toString(),
       currency, country, phone ?? null, reference,
       defMargin.toString(), feeAmt.toString(),
       JSON.stringify({
         initiatedAt: new Date().toISOString(),
         provider: "MAVIANCE_ENKAP",
         paymentMethod: "CARD",
         paymentLinkId: link.id,
         paymentLinkToken: token,
         paymentLinkTitle: link.title,
       })]
    );
    const txSel = await pgQuery<{ id: number; status: string; currency: string; amount: string }>(
      `SELECT id, status, currency, amount FROM transactions WHERE id = $1`,
      [txIns.insertId]
    );
    const tx = txSel.rows[0];

    const configuredPaymentPageBaseUrl = process.env["YOOKLINK_BASE_URL"]?.trim();
    const paymentPageBaseUrl = configuredPaymentPageBaseUrl ||
      (process.env.NODE_ENV === "production"
        ? "https://pay.yookpay.com"
        : process.env["APP_URL"] ?? `https://${process.env["REPLIT_DOMAINS"]?.split(",")[0] ?? "localhost:5000"}`);
    const returnUrl = `${paymentPageBaseUrl.replace(/\/+$/, "")}/pay/${token}`;
    const notificationUrl = getMavianceIpnUrl("/api/ipn/enkap");

    let order: Awaited<ReturnType<typeof enkapPlaceOrder>>;
    try {
      order = await enkapPlaceOrder({
        amount,
        currency,
        merchantReference: reference,
        description: (link.title ?? "Paiement YookPay").slice(0, 50),
        customerName: customerName ?? "Client",
        email,
        phoneNumber: phone,
        langKey: "fr",
        returnUrl,
        notificationUrl,
      });
    } catch (err) {
      await pgQuery(
        `UPDATE transactions
         SET status = 'FAILED',
             metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb,
             updated_at = NOW()
         WHERE id = $2`,
        [JSON.stringify({ providerError: err instanceof Error ? err.message : String(err) }), tx.id],
      );
      res.status(502).json({
        error: "EnkapError",
        message: err instanceof Error ? err.message : "Erreur lors de la connexion au service de paiement par carte",
      });
      return;
    }

    await pgQuery(
      `UPDATE transactions
       SET provider_reference = $1,
           metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
           updated_at = NOW()
       WHERE id = $3`,
      [order.orderTransactionId,
       JSON.stringify({ enkapOrderTransactionId: order.orderTransactionId, enkapRedirectUrl: order.redirectUrl }),
       tx.id],
    );

    res.status(201).json({
      transaction: { id: tx.id, amount: parseFloat(tx.amount), currency: tx.currency, status: "PENDING" },
      provider: "MAVIANCE_ENKAP",
      redirectUrl: order.redirectUrl,
      pending: true,
      message: "Redirection vers la page de paiement sécurisée par carte...",
    });
  } catch (err: any) {
    const code = err && typeof err === "object" && "code" in err ? String(err.code) : "UNKNOWN";
    req.log.error({ code }, "Payment-link card payment initialization failed");
    res.status(500).json({
      error: "InternalError",
      message: "Impossible de confirmer le statut du paiement. Vérifiez votre compte avant de réessayer.",
    });
  }
});

// POST /api/payment-links/public/fee-preview — public fee calculation (no auth)
router.post("/public/fee-preview", publicReadRateLimit, async (req, res) => {
  const schema = z.object({
    amount:   z.number().positive(),
    country:  z.string().min(2),
    operator: z.string().min(2),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: "ValidationError" }); return; }
  const { amount, country, operator } = parse.data;
  try {
    const currency = CURRENCY_MAP[country.toUpperCase() as Country];
    const route = currency
      ? await getAfribapayRoute(country, operator, currency, "DEPOSIT")
      : null;
    if (!route?.supportsPayin) {
      res.status(400).json({
        error: "UnsupportedAfribapayRoute",
        message: "Cette route n’est pas présente dans le catalogue Afribapay des dépôts.",
      });
      return;
    }
    const breakdown = calculateFee(amount, country as Country, operator as Operator, "DEPOSIT");
    res.json({
      grossAmount: amount,
      feeRate:     breakdown.feeRate,
      feeAmount:   breakdown.feeAmount,
      netAmount:   breakdown.netAmount,
      currency:    CURRENCY_MAP[country as Country] ?? "XOF",
    });
  } catch {
    res.status(400).json({ error: "CalculationError", message: "Impossible de calculer les frais" });
  }
});

// GET /api/payment-links/public/tx/:txId — public status polling for payment link transactions
router.get("/public/tx/:txId", publicReadRateLimit, async (req, res) => {
  const txId = parseInt(String(req.params.txId), 10);
  const linkToken = req.get("x-payment-link-token") ?? "";
  if (isNaN(txId)) { res.status(400).json({ error: "Invalid ID" }); return; }
  if (!linkToken) { res.status(400).json({ error: "PaymentLinkTokenRequired" }); return; }
  try {
    const r = await pgQuery<{
      id: number;
      user_id: number;
      status: string;
      amount: string;
      net_amount: string;
      currency: string;
      reference: string;
      provider_reference: string | null;
      metadata: unknown;
    }>(
      `SELECT id, user_id, status, amount, net_amount, currency, reference,
              provider_reference, metadata
       FROM transactions WHERE id = $1
       AND metadata ? 'paymentLinkId'`,
      [txId]
    );
    if (!r.rows.length) { res.status(404).json({ error: "NotFound" }); return; }
    const row = r.rows[0];
    const meta = (row.metadata ?? {}) as Record<string, unknown>;
    if (meta.paymentLinkToken !== linkToken) { res.status(404).json({ error: "NotFound" }); return; }
    let status = row.status;
    let failureReason =
      typeof meta.pixMessage === "string" ? meta.pixMessage :
      typeof meta.providerError === "string" ? meta.providerError :
      typeof meta.mavMessage === "string" ? meta.mavMessage :
      typeof meta.mavErrorCode === "string" ? meta.mavErrorCode :
      typeof meta.expireReason === "string" ? meta.expireReason : null;

    if (status === "PENDING" && meta.provider === "IZICHANGE") {
      try {
        const [tx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.id, row.id))
          .limit(1);
        if (tx) {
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
          const [fresh] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, row.id))
            .limit(1);
          if (fresh) {
            status = fresh.status;
            const freshMeta = (fresh.metadata ?? {}) as Record<string, unknown>;
            failureReason = typeof freshMeta.izipayFailureReason === "string"
              ? freshMeta.izipayFailureReason
              : failureReason;
          }
        }
      } catch (err) {
        req.log?.warn({ err, txId }, "Payment-link IziChangePay status check failed");
      }
    }

    if (status === "PENDING" && meta.provider === "MAVIANCE_ENKAP") {
      try {
        const enkapRes = await enkapStatusByRef(row.reference);
        if (enkapRes && typeof enkapRes.paymentStatus === "string") {
          const isSuccess = isEnkapSuccess(enkapRes.paymentStatus);
          const isFailed  = isEnkapFailed(enkapRes.paymentStatus);
          if (isSuccess || isFailed) {
            const nextStatus = isSuccess ? "SUCCESS" : "FAILED";
            const update = await pgQuery(
              `UPDATE transactions
               SET status = $1,
                   metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
                   updated_at = NOW()
               WHERE id = $3 AND status = 'PENDING'`,
              [
                nextStatus,
                JSON.stringify({
                  enkapStatus: enkapRes.paymentStatus,
                  statusSyncedAt: new Date().toISOString(),
                }),
                row.id,
              ],
            );
            status = nextStatus;
            failureReason = isFailed ? `Paiement carte ${enkapRes.paymentStatus}` : null;
            // Only the request that claims the pending row may credit the wallet.
            if (isSuccess && update.affectedRows > 0) {
              await pgQuery(
                `UPDATE wallets
                 SET balance = CAST(CAST(balance AS DECIMAL(30,10)) + CAST($1 AS DECIMAL(30,10)) AS CHAR),
                     updated_at = NOW()
                 WHERE user_id = $2 AND currency = $3`,
                [row.net_amount, row.user_id, row.currency],
              );
            }
          }
        }
      } catch (err) {
        req.log?.warn({ err, txId }, "Payment-link e-nkap status check failed");
      }
    }

    if (status === "PENDING" && meta.provider === "MAVIANCE") {
      try {
        // The supplied Mobile Money collection verifies CASHIN/CASHOUT
        // transactions with the integrator trid.
        const mavInitiatedAt =
          typeof meta.mavInitiatedAt === "string" ? meta.mavInitiatedAt :
          typeof meta.initiatedAt === "string" ? meta.initiatedAt :
          undefined;
        const canVerify = await claimMavianceVerifySlot(row.id, "CASHOUT", mavInitiatedAt);
        const mavStatus = canVerify ? await mavVerifyTx(row.reference) : null;
        if (mavStatus) {
          const isSuccess = isMavianceSuccess(mavStatus.status);
          const isFailed = isMavianceFailed(mavStatus.status);
          if (isSuccess || isFailed) {
            const nextStatus = isSuccess ? "SUCCESS" : "FAILED";
            const update = await pgQuery(
              `UPDATE transactions
               SET status = $1,
                   provider_reference = COALESCE($2, provider_reference),
                   metadata = COALESCE(metadata, '{}'::jsonb) || $3::jsonb,
                   updated_at = NOW()
               WHERE id = $4 AND status = 'PENDING'`,
              [
                nextStatus,
                mavStatus.payToken ?? null,
                JSON.stringify({
                  mavStatus: mavStatus.status,
                  mavErrorCode: mavStatus.errorCode,
                  mavMessage: mavStatus.message,
                  statusSyncedAt: new Date().toISOString(),
                }),
                row.id,
              ],
            );
            status = nextStatus;
            failureReason = isFailed ? (mavStatus.message ?? mavStatus.errorCode ?? null) : null;

            // Only the request that claims the pending row may credit the
            // merchant wallet. This prevents duplicate credits from polling.
            if (isSuccess && update.affectedRows > 0) {
              await pgQuery(
                `UPDATE wallets
                 SET balance = CAST(CAST(balance AS DECIMAL(30,10)) + CAST($1 AS DECIMAL(30,10)) AS CHAR),
                     updated_at = NOW()
                 WHERE user_id = $2 AND currency = $3`,
                [row.net_amount, row.user_id, row.currency],
              );
            }
          }
        }
      } catch (err) {
        req.log?.warn({ err, txId }, "Payment-link Maviance status check failed");
      }
    }

    if (status === "PENDING" && String(meta.provider ?? "").toUpperCase() === "AFRIBAPAY") {
      const lastVerifiedAt = Date.parse(String(meta.afribapayLastVerifiedAt ?? ""));
      if (!Number.isFinite(lastVerifiedAt) || Date.now() - lastVerifiedAt >= 30_000) {
        try {
          const [fullTx] = await db.select().from(transactionsTable)
            .where(eq(transactionsTable.id, row.id))
            .limit(1);
          if (fullTx) {
            const result = await getAfribapayTransactionStatus({
              orderId: String(meta.afribapayOrderId ?? row.reference),
            });
            await settleAfribapayResult(fullTx, result);
            const [fresh] = await db.select().from(transactionsTable)
              .where(eq(transactionsTable.id, row.id))
              .limit(1);
            if (fresh) {
              status = fresh.status;
              const freshMeta = (fresh.metadata as Record<string, unknown> | null) ?? {};
              failureReason = status === "FAILED" ? "Afribapay n’a pas confirmé le paiement." : null;
              if (status === "PENDING") {
                meta.afribapayLastVerifiedAt = freshMeta.afribapayLastVerifiedAt;
              }
            }
          }
        } catch (err) {
          req.log?.warn({ err, txId }, "Payment-link Afribapay status check failed");
        }
      }
    }

    res.json({
      status,
      amount: parseFloat(row.amount),
      currency: row.currency,
      failureReason,
    });
  } catch (err) {
    res.status(500).json({ error: "InternalError" });
  }
});

// POST /api/payment-links/public/:token/pay-crypto — public: USDT payment via IziChangePay
router.post("/public/:token/pay-crypto", publicPaymentRateLimit, async (req, res) => {
  const schema = z.object({
    amountUsdt: z.union([
      z.string().regex(/^(?=.*[1-9])\d{1,18}(\.\d{1,2})?$/),
      z.number().min(0.01).max(1_000_000_000),
    ]).transform((value) => typeof value === "number" ? value.toFixed(2) : value),
    customerName: z.string().trim().min(1).max(50),
    email: z.string().email(),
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
  const { token } = req.params;
  const amountUsdt = Number(parse.data.amountUsdt);
  const { customerName, email } = parse.data;
  const requestedCoin = parse.data.networkCode;
  const selectedNetwork = USDT_NETWORKS.find((network) => network.assetCode === requestedCoin)!;
  const minimumAmount = await getTransactionMinimum("USDT", "DEPOSIT");
  if (!Number.isFinite(amountUsdt) || amountUsdt < minimumAmount) {
    res.status(400).json({ error: "BelowMinimum", message: `Montant minimum : ${minimumAmount} USDT` });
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

  // Load the payment link
  const linkRes = await pgQuery<{ id: number; user_id: number; is_active: boolean | number }>(
    "SELECT id, user_id, is_active FROM payment_links WHERE token = $1",
    [token]
  );
  if (!linkRes.rows.length || !linkRes.rows[0].is_active) {
    res.status(404).json({ error: "NotFound", message: "Lien de paiement introuvable ou expiré" });
    return;
  }
  const link = linkRes.rows[0];
  const merchantId = link.user_id;

  const reference = generateReference();

  try {
    // Create pending transaction in merchant's wallet
    const txRes = await pgQuery(
      `INSERT INTO transactions (user_id, type, status, amount, fee, net_amount, currency, country, operator, phone, reference, fee_rate, yookpay_margin, metadata)
       VALUES ($1,'DEPOSIT','PENDING',$2,'0',$3,'USDT','ZZ','CRYPTO','',$4,'0','0',$5)
       RETURNING id`,
      [merchantId, amountUsdt.toFixed(2), amountUsdt.toFixed(2), reference,
        JSON.stringify({
          provider: "IZICHANGE",
          paymentLinkId: link.id,
          paymentLinkToken: token,
          customerName,
          customerEmail: email,
          merchantReference: reference,
          idempotencyKey: reference,
           requestedAssetCode: requestedCoin,
          requestedAmount: amountUsdt.toFixed(2),
          initiatedAt: new Date().toISOString(),
        })]
    );
    const txId = txRes.insertId;

    const nameParts = customerName.trim().split(/\s+/).filter(Boolean);
    try {
      const result = await createIziDirectCharge({
        requestedCoin,
        amount: amountUsdt.toFixed(2),
        customer: {
          firstName: nameParts[0],
          lastName: nameParts.slice(1).join(" ") || nameParts[0],
          email,
        },
        merchantReference: reference,
        metadata: { paymentLinkId: link.id, paymentLinkToken: token, transactionId: txId },
      });
      if (!result.id || !result.depositAddress) {
        await pgQuery(
          `UPDATE transactions SET metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb WHERE id = $2`,
          [JSON.stringify({ creationOutcomeUnknown: true, providerResponseMissingAddress: true }), txId],
        );
        res.status(502).json({
          error: "ProviderResponseInvalid",
          message: "IziChangePay n’a pas retourné l’adresse de dépôt. La demande reste en vérification.",
          txId,
        });
        return;
      }

      await pgQuery(
        `UPDATE transactions
         SET provider_reference = $1, metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb
         WHERE id = $3`,
        [
          result.id,
          JSON.stringify({
            provider: "IZICHANGE",
            izipayPaymentIntentId: result.id,
            payAddress: result.depositAddress,
            payMemo: result.depositMemo ?? result.memo ?? null,
            payCurrency: "USDT",
            assetCode: result.assetCode ?? requestedCoin,
            networkCode: requestedCoin,
            payAmount: result.amountToSend ?? amountUsdt.toFixed(2),
            expiresAt: result.expiresAt ?? null,
          }),
          txId,
        ],
      );
      res.status(201).json({
        txId,
        payAddress: result.depositAddress,
        payMemo: result.depositMemo ?? result.memo ?? null,
        payAmount: result.amountToSend ?? amountUsdt.toFixed(2),
        payCurrency: "USDT",
        network: selectedNetwork.label,
        networkCode: requestedCoin,
        paymentIntentId: result.id,
        expiresAt: result.expiresAt ?? null,
        message: "Envoyez le montant USDT indiqué à l’adresse. La confirmation sera mise à jour automatiquement.",
      });
    } catch (providerError) {
      const definiteRejection = providerError instanceof IziPayApiError &&
        providerError.statusCode >= 400 &&
        providerError.statusCode < 500 &&
        providerError.statusCode !== 408 &&
        providerError.statusCode !== 409;
      if (definiteRejection) {
        await pgQuery(
          `UPDATE transactions SET status = 'FAILED',
             metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb
           WHERE id = $2 AND status = 'PENDING'`,
          [JSON.stringify({ creationRejected: true, providerError: providerError.message }), txId],
        );
        res.status(400).json({ error: "IziChangePayError", message: providerError.message, txId });
        return;
      }
      await pgQuery(
        `UPDATE transactions SET metadata = COALESCE(metadata, '{}'::jsonb) || $1::jsonb WHERE id = $2`,
        [JSON.stringify({ creationOutcomeUnknown: true, lastProviderError: providerError instanceof Error ? providerError.message : "unknown" }), txId],
      );
      res.status(503).json({
        error: "ProviderConfirmationPending",
        message: "La réponse d’IziChangePay est incertaine. La demande est conservée pour vérification; ne la relancez pas tout de suite.",
        txId,
        reference,
      });
    }
  } catch (err) {
    req.log?.error({ err, reference }, "IziChangePay payment-link charge failed");
    res.status(500).json({ error: "InternalError", message: "Impossible de créer le paiement crypto." });
  }
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

// countries is stored in a TEXT column as a JSON-encoded string array.
function serializeCountries(countries: string[]): string {
  return JSON.stringify(countries ?? []);
}

function parseCountries(value: unknown): string[] {
  if (Array.isArray(value)) return value as string[];
  if (typeof value !== "string" || value.length === 0) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // Legacy fallback: comma-separated values.
    return value.split(",").map((c) => c.trim()).filter(Boolean);
  }
}

function formatLink(row: any) {
  return {
    id:               row.id,
    token:            row.token,
    title:            row.title,
    description:      row.description,
    photoData:        row.photo_data,
    priceType:        row.price_type,
    priceAmount:      row.price_amount ? parseFloat(row.price_amount) : null,
    currency:         row.currency,
    countries:        parseCountries(row.countries),
    isActive:         row.is_active,
    clickCount:       parseInt(row.click_count) || 0,
    transactionCount: parseInt(row.transaction_count) || 0,
    rejectedCount:    parseInt(row.rejected_count) || 0,
    totalCollected:   parseFloat(row.total_collected) || 0,
    createdAt:        row.created_at,
  };
}

export default router;
