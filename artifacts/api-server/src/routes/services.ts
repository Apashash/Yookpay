import { Router } from "express";
import { authMiddleware, type AuthRequest } from "../middlewares/authMiddleware";
import { FEE_TABLE, CURRENCY_MAP, type Country, type Operator } from "../services/feeService";
import { getDefaultMargin } from "../lib/marginCache";
import { db, pgQuery } from "@workspace/db";
import { sql } from "drizzle-orm";
import { createQuote, getServiceList } from "../lib/maviance";
import { z } from "zod";
import { publicReadRateLimit } from "../middlewares/rateLimitMiddleware";
import {
  getAccountPeMethod,
  getAccountPeNigeriaBanks,
  isAccountPePayinConfigured,
  isAccountPePayoutConfigured,
} from "../lib/accountpe";
import {
  getPaydunyaChannel,
  isPaydunyaConfigured,
  isPaydunyaSoftPayConfigured,
  paydunyaSoftPayRequiresOtp,
} from "../lib/paydunya";
import {
  getMeSombAvailableCountries,
  getMeSombService,
} from "../lib/mesomb";
import {
  getPixPayDocumentedServiceId,
  isPixPayDocumentedRouteImplemented,
  PIXPAY_DOCUMENTED_CATALOG,
} from "../lib/pixpay-catalog";
import {
  AfribapayApiError,
  getAfribapayRouteCatalog,
  getAfribapayRoute,
  isAfribapayConfigured,
  type AfribapayRoute,
} from "../lib/afribapay";
import { resolvePaymentProvider } from "../lib/merchantApiContract";
import { shouldUseAfribapayCatalogRoute } from "../lib/providerPreference";
import { resolveProviderFeeRate } from "../lib/globalOperatorFees";
import { parseUserOperatorMargin, resolveUserOperatorMargin } from "../lib/userOperatorMargins";
import { normalizeCountryOperatorCatalog, type CountryOperatorCatalogRow } from "../lib/countryOperatorCatalog";

const router = Router();

function assertAfribapayFeeCoverage(routes: AfribapayRoute[]) {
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
}

router.get("/accountpe/nigeria-banks", authMiddleware, async (_req: AuthRequest, res) => {
  if (!isAccountPePayoutConfigured()) {
    res.status(503).json({ error: "ProviderNotConfigured", message: "AccountPe retrait n’est pas configuré." });
    return;
  }
  try {
    const banks = await getAccountPeNigeriaBanks();
    res.json({ banks });
  } catch (error) {
    res.status(502).json({
      error: "ProviderError",
      message: error instanceof Error ? error.message : "La liste des banques du Nigeria est indisponible.",
    });
  }
});

// GET /services/maviance — configured Maviance countries, operators and services.
// This is the local catalogue. Fees are not included because Maviance calculates
// them dynamically for each amount; use /maviance/quote for the exact fee.
router.get("/maviance", publicReadRateLimit, async (_req, res) => {
  try {
    const result = await db.execute<{
      country: string | null;
      currency: string;
      operator: string;
      type: string;
      service_id: number;
      active: boolean;
      notes: string | null;
    }>(sql`
      SELECT country, currency, operator, type, service_id, active, notes
      FROM maviance_services
      WHERE active = true
      ORDER BY country, currency, operator, type
    `);

    const countries: Record<string, {
      currency: string;
      operators: Record<string, {
        deposit?: { serviceId: number; notes: string | null };
        withdrawal?: { serviceId: number; notes: string | null };
        card?: { serviceId: number; notes: string | null };
      }>;
    }> = {};

    for (const row of result.rows) {
      const country = row.country?.toUpperCase();
      if (!country) continue;
      const operator = row.operator.toUpperCase();
      countries[country] ??= { currency: row.currency.toUpperCase(), operators: {} };
      countries[country].operators[operator] ??= {};
      const service = {
        serviceId: Number(row.service_id),
        notes: row.notes,
      };
      if (row.type === "DEPOSIT") countries[country].operators[operator].deposit = service;
      if (row.type === "WITHDRAWAL") countries[country].operators[operator].withdrawal = service;
      if (row.type === "CARD") countries[country].operators[operator].card = service;
    }

    res.json({
      provider: "MAVIANCE",
      source: "configured_services",
      fees: {
        mode: "dynamic_quote",
        quoteEndpoint: "/api/services/maviance/quote",
        message: "Les frais Maviance sont retournés par le devis selon le montant, le service et la devise.",
      },
      countries,
    });
  } catch (err) {
    _req.log?.error({ err }, "Get Maviance catalogue error");
    res.status(500).json({ error: "InternalError", message: "Impossible de charger le catalogue Maviance" });
  }
});

// GET /services/maviance/live — services currently exposed by the Maviance API.
// Requires Maviance credentials and calls the provider at request time.
router.get("/maviance/live", publicReadRateLimit, async (req, res) => {
  const type = typeof req.query.type === "string" ? req.query.type.toUpperCase() : undefined;
  if (type && !["CASHIN", "CASHOUT", "CARD", "TOPUP", "PRODUCT", "SUBSCRIPTION", "SEARCHABLE_BILL"].includes(type)) {
    res.status(400).json({ error: "ValidationError", message: "Type de service Maviance invalide" });
    return;
  }
  try {
    const services = await getServiceList(type);
    res.json({ provider: "MAVIANCE", source: "live_api", type: type ?? null, services });
  } catch (err) {
    req.log.error({ err, type }, "Get live Maviance services error");
    const message = err instanceof Error ? err.message : "Maviance service list unavailable";
    res.status(502).json({ error: "ProviderError", message });
  }
});

// POST /services/maviance/quote — exact Maviance provider fee for a transaction.
// The amount is the amount sent to Maviance, before YookPay's own margin.
router.post("/maviance/quote", publicReadRateLimit, async (req, res) => {
  const schema = z.object({
    serviceId: z.number().int().positive(),
    amount: z.number().positive(),
    currency: z.enum(["XAF", "XOF", "CDF"]),
    operation: z.enum(["DEPOSIT", "WITHDRAWAL"]).default("DEPOSIT"),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "ValidationError",
      message: "serviceId, amount et currency (XAF/XOF/CDF) sont requis",
    });
    return;
  }

  try {
    const quote = await createQuote(
      parsed.data.serviceId,
      parsed.data.amount,
      parsed.data.currency,
      parsed.data.operation === "WITHDRAWAL" ? "CASHIN" : "CASHOUT",
    );
    res.json({
      provider: "MAVIANCE",
      serviceId: parsed.data.serviceId,
      requestedAmount: parsed.data.amount,
      currency: parsed.data.currency,
      operation: parsed.data.operation,
      quoteId: quote.quoteId,
      payToken: quote.quoteId,
      providerFee: Number(quote.fees ?? 0),
      providerAmount: Number(quote.amount ?? parsed.data.amount),
      expiresAt: quote.expiry ?? null,
      quote,
    });
  } catch (err) {
    req.log.error({ err, body: parsed.data }, "Maviance quote error");
    const message = err instanceof Error ? err.message : "Maviance quote unavailable";
    res.status(502).json({ error: "ProviderError", message });
  }
});

// GET /services/fees — per-account overrides take precedence over global operator settings.
router.get("/fees", authMiddleware, async (req: AuthRequest, res) => {
  try {
    if (!isAfribapayConfigured("DEPOSIT") && !isAfribapayConfigured("WITHDRAWAL")) {
      throw new AfribapayApiError("Afribapay credentials are not configured.", null);
    }
    const afribaCatalog = await getAfribapayRouteCatalog(
      (country) => CURRENCY_MAP[country as keyof typeof CURRENCY_MAP],
    );
    assertAfribapayFeeCoverage(afribaCatalog);
    const afribaRouteKeys = new Set(
      afribaCatalog.map((route) => `${route.country}:${route.operator}`),
    );
    // Load per-user operator fee overrides from admin-managed table
    const overrideRows = await db.execute<{
      country: string;
      operator: string;
      pixpay_deposit: string;
      pixpay_withdrawal: string;
      margin_deposit: string | null;
      margin_withdrawal: string | null;
    }>(sql`
      SELECT country, operator, pixpay_deposit, pixpay_withdrawal, margin_deposit, margin_withdrawal
      FROM user_operator_fees
      WHERE user_id = ${req.userId!}
    `);

    // Build lookup: "COUNTRY:OPERATOR" → { pixpayD, pixpayW, marginD, marginW }
    const overrideMap: Record<string, {
      pixpayD: number; pixpayW: number; marginD: number | null; marginW: number | null;
    }> = {};
    for (const r of overrideRows.rows) {
      overrideMap[`${r.country}:${r.operator}`] = {
        pixpayD:  parseFloat(r.pixpay_deposit),
        pixpayW:  parseFloat(r.pixpay_withdrawal),
        marginD:  parseUserOperatorMargin(r.margin_deposit),
        marginW:  parseUserOperatorMargin(r.margin_withdrawal),
      };
    }

    const globalFeeRows = await pgQuery<{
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
    `);
    const globalProviderFeeRows = await pgQuery<{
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
    }[] }));
    const providerConfigRows = await pgQuery<{
      country: string;
      operator: string;
      type: string;
      provider: string;
    }>("SELECT country, operator, type, provider FROM payment_provider_config");
    const userProviderRows = await pgQuery<{
      country: string;
      operator: string;
      type: string;
      provider: string;
    }>(
      "SELECT country, operator, type, provider FROM user_operator_provider_overrides WHERE user_id = $1",
      [req.userId!],
    );
    const userProviderConfig = new Map<string, string>(
      userProviderRows.rows.map((row) => [
        `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.type.toUpperCase()}`,
        row.provider.toUpperCase(),
      ]),
    );
    const defMargin = await getDefaultMargin();
    const providerConfig = new Map(
      providerConfigRows.rows.map((row) => [
        `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.type.toUpperCase()}`,
        row.provider,
      ]),
    );
    const globalProviderFeeMap = new Map(
      globalProviderFeeRows.rows.map((row) => [
        `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.provider.toUpperCase()}:${row.transaction_type.toUpperCase()}`,
        Number(row.provider_fee),
      ]),
    );
    const globalFeeMap: Record<string, {
      providerFeeDeposit: number;
      providerFeeWithdrawal: number;
      marginDeposit: number;
      marginWithdrawal: number;
    }> = {};
    for (const row of globalFeeRows.rows) {
      globalFeeMap[`${row.country.toUpperCase()}:${row.operator.toUpperCase()}`] = {
        providerFeeDeposit: Number(row.provider_fee_deposit),
        providerFeeWithdrawal: Number(row.provider_fee_withdrawal),
        marginDeposit: resolveUserOperatorMargin(row.yook_margin_deposit, defMargin),
        marginWithdrawal: resolveUserOperatorMargin(row.yook_margin_withdrawal, defMargin),
      };
    }

    const hasCustomFees = Object.values(overrideMap).some(
      (override) => override.marginD !== null || override.marginW !== null,
    );

    const result: Record<string, {
      currency: string;
      operators: Array<{
        name: string;
        deposit:    { rate: number; pixpay: number; margin: number; minFee: number; maxFee: number | null; isCustom: boolean };
        withdrawal: { rate: number; pixpay: number; margin: number; minFee: number; maxFee: number | null; isCustom: boolean };
        transfer:   { rate: number; pixpay: number; margin: number; minFee: number; maxFee: number | null; isCustom: boolean };
      }>;
    }> = {};

    for (const [country, table] of Object.entries(FEE_TABLE)) {
      const operators = [];
      for (const [operator, config] of Object.entries(table)) {
        if (!afribaRouteKeys.has(`${country.toUpperCase()}:${operator.toUpperCase()}`)) continue;
        const override = overrideMap[`${country}:${operator}`];
        const globalFee = globalFeeMap[`${country.toUpperCase()}:${operator.toUpperCase()}`];
        const isCustomDeposit = override?.marginD !== null && override?.marginD !== undefined;
        const isCustomWithdrawal = override?.marginW !== null && override?.marginW !== undefined;

        const providerFor = (type: "DEPOSIT" | "WITHDRAWAL") =>
          resolvePaymentProvider(
            userProviderConfig.get(`${country}:${operator}:${type}`) ??
              providerConfig.get(`${country}:${operator}:${type}`),
            process.env["PAYMENT_PROVIDER"],
          );
        const defaultProviderFor = (type: "DEPOSIT" | "WITHDRAWAL") =>
          resolvePaymentProvider(
            providerConfig.get(`${country}:${operator}:${type}`),
            process.env["PAYMENT_PROVIDER"],
          );
        const depositProvider = providerFor("DEPOSIT");
        const withdrawalProvider = providerFor("WITHDRAWAL");
        const legacyDepositFee = globalFee?.providerFeeDeposit;
        const legacyWithdrawalFee = globalFee?.providerFeeWithdrawal;
        const pixpayD = resolveProviderFeeRate({
          provider: depositProvider,
          defaultProvider: defaultProviderFor("DEPOSIT"),
          savedProviderFee: globalProviderFeeMap.get(
            `${country.toUpperCase()}:${operator.toUpperCase()}:${depositProvider}:DEPOSIT`,
          ),
          legacyProviderFee: legacyDepositFee,
          fallbackProviderFee: config.DEPOSIT.rate,
        });
        const pixpayW = resolveProviderFeeRate({
          provider: withdrawalProvider,
          defaultProvider: defaultProviderFor("WITHDRAWAL"),
          savedProviderFee: globalProviderFeeMap.get(
            `${country.toUpperCase()}:${operator.toUpperCase()}:${withdrawalProvider}:WITHDRAWAL`,
          ),
          legacyProviderFee: legacyWithdrawalFee,
          fallbackProviderFee: config.WITHDRAWAL.rate,
        });
        const pixpayT  = config.TRANSFER.rate;
        const marginD  = resolveUserOperatorMargin(override?.marginD, globalFee?.marginDeposit ?? defMargin);
        const marginW  = resolveUserOperatorMargin(override?.marginW, globalFee?.marginWithdrawal ?? defMargin);
        const marginT  = override?.marginD ?? defMargin;
        const currency = CURRENCY_MAP[country as Country];
        const getTaxRate = async (type: "DEPOSIT" | "WITHDRAWAL") => {
          const provider = providerFor(type);
          if (provider !== "AFRIBAPAY") return 0;
          const route = await getAfribapayRoute(
            country,
            operator,
            currency,
            type,
          );
          if (!route || route.taxRatePercent === null) {
            throw new Error(`Tax rate unavailable for ${country}/${operator}/${type}.`);
          }
          return route.taxRatePercent;
        };
        const [depositTaxRate, withdrawalTaxRate] = await Promise.all([
          getTaxRate("DEPOSIT"),
          getTaxRate("WITHDRAWAL"),
        ]);

        operators.push({
          name: operator,
          deposit: {
            rate:    (pixpayD + marginD) * (1 + depositTaxRate / 100),
            pixpay:  pixpayD,
            margin:  marginD,
            minFee:  config.DEPOSIT.minFee + Math.round(config.DEPOSIT.minFee * depositTaxRate / 100),
            maxFee:  config.DEPOSIT.maxFee === null
              ? null
              : config.DEPOSIT.maxFee + Math.round(config.DEPOSIT.maxFee * depositTaxRate / 100),
            isCustom: isCustomDeposit,
          },
          withdrawal: {
            rate:    (pixpayW + marginW) * (1 + withdrawalTaxRate / 100),
            pixpay:  pixpayW,
            margin:  marginW,
            minFee:  config.WITHDRAWAL.minFee + Math.round(config.WITHDRAWAL.minFee * withdrawalTaxRate / 100),
            maxFee:  config.WITHDRAWAL.maxFee === null
              ? null
              : config.WITHDRAWAL.maxFee + Math.round(config.WITHDRAWAL.maxFee * withdrawalTaxRate / 100),
            isCustom: isCustomWithdrawal,
          },
          transfer: {
            rate:    pixpayT + marginT,
            pixpay:  pixpayT,
            margin:  marginT,
            minFee:  config.TRANSFER.minFee,
            maxFee:  config.TRANSFER.maxFee,
            isCustom: isCustomDeposit,
          },
        });
      }
      result[country] = {
        currency: CURRENCY_MAP[country as keyof typeof CURRENCY_MAP],
        operators,
      };
    }

    res.json({ fees: result, hasCustomFees });
  } catch (err) {
    req.log.error({ err }, "Get services fees error");
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue Afribapay est temporairement indisponible.",
    });
  }
});

// Active merchant routes. Internal source details stay out of the merchant API.
export async function getAvailableOperatorMap(userId?: number | null) {
    // Merge services from all configured providers; operator appears once.
    const [pixResult, mavResult, pawaResult, statusResult, accountPeRoutes, paydunyaRoutes, meSombRoutes, afribaPayRoutes, globalProviderRows, userProviderRows] = await Promise.all([
      db.execute<{ operator: string; country: string; type: string }>(
        sql`SELECT operator, country, type FROM pixpay_services WHERE active = true`
      ),
      db.execute<{ operator: string; country: string; type: string }>(
        sql`SELECT operator, country, type FROM maviance_services WHERE active = true`
      ).catch(() => ({ rows: [] as Array<{ operator: string; country: string; type: string }> })),
      db.execute<{ operator: string; country: string; type: string }>(
        sql`SELECT operator, country, type FROM pawapay_services WHERE active = true`
      ).catch(() => ({ rows: [] as Array<{ operator: string; country: string; type: string }> })),
      pgQuery<{ country: string; operator: string; active: number | string }>(
        "SELECT country, operator, active FROM global_operator_status",
      ).catch(() => ({ rows: [] as Array<{ country: string; operator: string; active: number | string }> })),
      pgQuery<{ country: string; operator: string; type: string }>(
        "SELECT country, operator, type FROM payment_provider_config WHERE type IN ('DEPOSIT','WITHDRAWAL') AND provider='ACCOUNTPE'",
      ).catch(() => ({ rows: [] as Array<{ country: string; operator: string; type: string }> })),
      pgQuery<{ country: string; operator: string; type: string }>(
        "SELECT country, operator, type FROM payment_provider_config WHERE type IN ('DEPOSIT','WITHDRAWAL') AND provider='PAYDUNYA'",
      ).catch(() => ({ rows: [] as Array<{ country: string; operator: string; type: string }> })),
      pgQuery<{ country: string; operator: string; type: string }>(
        "SELECT country, operator, type FROM payment_provider_config WHERE type IN ('DEPOSIT','WITHDRAWAL') AND provider='MESOMB'",
      ).catch(() => ({ rows: [] as Array<{ country: string; operator: string; type: string }> })),
      pgQuery<{ country: string; operator: string; type: string }>(
        "SELECT country, operator, type FROM payment_provider_config WHERE type IN ('DEPOSIT','WITHDRAWAL') AND provider='AFRIBAPAY'",
      ).catch(() => ({ rows: [] as Array<{ country: string; operator: string; type: string }> })),
      pgQuery<{ country: string; operator: string; type: string; provider: string }>(
        "SELECT country, operator, type, provider FROM payment_provider_config WHERE type IN ('DEPOSIT','WITHDRAWAL')",
      ).catch(() => ({ rows: [] as Array<{ country: string; operator: string; type: string; provider: string }> })),
      userId == null
        ? Promise.resolve({ rows: [] as Array<{ country: string; operator: string; type: string; provider: string }> })
        : pgQuery<{ country: string; operator: string; type: string; provider: string }>(
            "SELECT country, operator, type, provider FROM user_operator_provider_overrides WHERE user_id = $1",
            [userId],
          ),
    ]);
    const meSombAvailableCountries: string[] = await getMeSombAvailableCountries().catch((): string[] => []);
    const afribaPayConfiguredForDeposit = isAfribapayConfigured("DEPOSIT");
    const afribaPayConfiguredForWithdrawal = isAfribapayConfigured("WITHDRAWAL");
    if (!afribaPayConfiguredForDeposit && !afribaPayConfiguredForWithdrawal) {
      throw new AfribapayApiError("Afribapay credentials are not configured.", null);
    }
    const afribaPayCatalog: AfribapayRoute[] = afribaPayConfiguredForDeposit || afribaPayConfiguredForWithdrawal
      ? await getAfribapayRouteCatalog((country) => CURRENCY_MAP[country as keyof typeof CURRENCY_MAP])
      : [];
    assertAfribapayFeeCoverage(afribaPayCatalog);
    const afribaRoutesByKey = new Map(
      afribaPayCatalog.map((route) => [`${route.country}:${route.operator}`, route]),
    );

    const map: Record<string, {
      countryName: string;
      countryFlag: string | null;
      operatorNames: Record<string, string>;
      deposit: string[];
      withdrawal: string[];
      providers: Record<string, string[]>;
      otp: Record<string, { required: boolean; mode: string | null; ussdCode: string | null }>;
    }> = {};
    const disabledOperators = new Set(
      statusResult.rows
        .filter((row) => Number(row.active) === 0)
        .map((row) => `${row.country.toUpperCase()}:${row.operator.toUpperCase()}`),
    );
    const globalProviderByRoute = new Map<string, string>(
      globalProviderRows.rows.map((row) => [
        `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.type.toUpperCase()}`,
        row.provider.toUpperCase(),
      ]),
    );
    const accountProviderByRoute = new Map<string, string>(
      userProviderRows.rows.map((row) => [
        `${row.country.toUpperCase()}:${row.operator.toUpperCase()}:${row.type.toUpperCase()}`,
        row.provider.toUpperCase(),
      ]),
    );

    const addRow = (row: { operator: string; country: string | null; type: string }, source: string, afribaRoute?: AfribapayRoute) => {
      const country  = row.country?.toUpperCase();
      const operator = row.operator?.toUpperCase();
      const type     = row.type?.toUpperCase();
      if (!country || !operator || !type) return;
      if (operator === "CARD" || operator === "SWYCHPE" || operator === "ACCOUNTPE") return;
      const catalogRoute = afribaRoutesByKey.get(`${country}:${operator}`);
      if (!catalogRoute || (type === "DEPOSIT" ? !catalogRoute.supportsPayin : !catalogRoute.supportsPayout)) return;
      if (disabledOperators.has(`${country}:${operator}`)) return;
      const routeKey = `${country}:${operator}:${type}`;
      if (userId != null) {
        const userProvider = accountProviderByRoute.get(routeKey);
        const globalProvider = globalProviderByRoute.get(routeKey);
        const fallbackProvider = shouldUseAfribapayCatalogRoute(
          globalProvider,
          userProvider,
          source === "AFRIBAPAY" && Boolean(catalogRoute),
        )
          ? "AFRIBAPAY"
          : resolvePaymentProvider(undefined, process.env["PAYMENT_PROVIDER"]);
        const selectedProvider = userProvider ?? globalProvider ?? fallbackProvider;
        if (source !== selectedProvider) return;
      } else {
        const globalProvider = globalProviderByRoute.get(routeKey);
        if (globalProvider ? source !== globalProvider : source !== "AFRIBAPAY") return;
      }
      if (!map[country]) {
        map[country] = {
          countryName: catalogRoute.countryName,
          countryFlag: catalogRoute.countryFlag,
          operatorNames: {},
          deposit: [],
          withdrawal: [],
          providers: {},
          otp: {},
        };
      }
      map[country].operatorNames[operator] = catalogRoute.providerName;
      if (type === "DEPOSIT"    && !map[country].deposit.includes(operator))    map[country].deposit.push(operator);
      if (type === "WITHDRAWAL" && !map[country].withdrawal.includes(operator)) map[country].withdrawal.push(operator);
      // Track which providers support each operator
      const pKey = `${operator}:${type}`;
      if (!map[country].providers[pKey]) map[country].providers[pKey] = [];
      if (!map[country].providers[pKey].includes(source)) map[country].providers[pKey].push(source);
      if (source === "AFRIBAPAY" && afribaRoute) {
        map[country].otp[pKey] = {
          required: afribaRoute.otpRequired,
          mode: afribaRoute.otpMode,
          ussdCode: afribaRoute.ussdCode,
        };
      }
    };

    for (const row of pixResult.rows as Array<{ operator: string; country: string | null; type: string }>) {
      if (!row.country || isPixPayDocumentedRouteImplemented(row.country, row.operator, row.type as "DEPOSIT" | "WITHDRAWAL")) {
        addRow(row, "PIXPAY");
      }
    }
    if (process.env["PIXPAY_ENV"] !== "production") {
      for (const entry of PIXPAY_DOCUMENTED_CATALOG) {
        for (const route of entry.operators) {
          if (isPixPayDocumentedRouteImplemented(entry.country, route.operator, "DEPOSIT") &&
            getPixPayDocumentedServiceId(entry.country, route.operator, "DEPOSIT") !== null) {
            addRow({ country: entry.country, operator: route.operator, type: "DEPOSIT" }, "PIXPAY");
          }
          if (isPixPayDocumentedRouteImplemented(entry.country, route.operator, "WITHDRAWAL") &&
            getPixPayDocumentedServiceId(entry.country, route.operator, "WITHDRAWAL") !== null) {
            addRow({ country: entry.country, operator: route.operator, type: "WITHDRAWAL" }, "PIXPAY");
          }
        }
      }
    }
    for (const row of mavResult.rows as Array<{ operator: string; country: string | null; type: string }>) {
      addRow(row, "MAVIANCE");
    }
    for (const row of pawaResult.rows as Array<{ operator: string; country: string | null; type: string }>) {
      addRow(row, "PAWAPAY");
    }
    for (const row of accountPeRoutes.rows) {
      const type = row.type.toUpperCase();
      const ready = type === "DEPOSIT" ? isAccountPePayinConfigured() : isAccountPePayoutConfigured();
      if (!ready) continue;
      const key = `${row.country.toUpperCase()}:${row.operator.toUpperCase()}`;
      if (disabledOperators.has(key)) continue;
      const method = await getAccountPeMethod(row.country, row.operator).catch(() => null);
      if (method) addRow({ ...row, type }, "ACCOUNTPE");
    }
    for (const row of paydunyaRoutes.rows) {
      const type = row.type.toUpperCase() as "DEPOSIT" | "WITHDRAWAL";
      const paydunyaReady = type === "DEPOSIT" ? isPaydunyaSoftPayConfigured() : isPaydunyaConfigured("WITHDRAWAL");
      if (!paydunyaReady) continue;
      if (!getPaydunyaChannel(row.country, row.operator, type)) continue;
      addRow({ ...row, type }, "PAYDUNYA");
    }
    for (const row of meSombRoutes.rows) {
      const country = row.country.toUpperCase();
      const operator = row.operator.toUpperCase();
      const type = row.type.toUpperCase();
      if (!meSombAvailableCountries.includes(country) || !getMeSombService(country, operator)) continue;
      if (disabledOperators.has(`${country}:${operator}`)) continue;
      addRow({ ...row, type }, "MESOMB");
    }
    for (const row of afribaPayRoutes.rows) {
      const country = row.country.toUpperCase();
      const operator = row.operator.toUpperCase();
      const type = row.type.toUpperCase() as "DEPOSIT" | "WITHDRAWAL";
      const ready = type === "DEPOSIT" ? afribaPayConfiguredForDeposit : afribaPayConfiguredForWithdrawal;
      const route = afribaRoutesByKey.get(`${country}:${operator}`);
      if (!ready || !route) continue;
      if (type === "DEPOSIT" ? !route.supportsPayin : !route.supportsPayout) continue;
      addRow({ ...row, type }, "AFRIBAPAY", route);
    }
    for (const route of afribaPayCatalog) {
      const key = `${route.country}:${route.operator}`;
      const operations = [
        {
          type: "DEPOSIT" as const,
          configured: afribaPayConfiguredForDeposit,
          supported: route.supportsPayin,
        },
        {
          type: "WITHDRAWAL" as const,
          configured: afribaPayConfiguredForWithdrawal,
          supported: route.supportsPayout,
        },
      ];
      for (const operation of operations) {
        if (!operation.configured || !operation.supported) continue;
        const routeKey = `${key}:${operation.type}`;
        const globalProvider = globalProviderByRoute.get(routeKey);
        const userProvider = accountProviderByRoute.get(routeKey);
        if (!shouldUseAfribapayCatalogRoute(globalProvider, userProvider, operation.supported)) continue;
        addRow(
          { country: route.country, operator: route.operator, type: operation.type },
          "AFRIBAPAY",
          route,
        );
      }
    }
    if (userId != null) {
      const afribaRoutesByKey = new Map(
        afribaPayCatalog.map((route) => [`${route.country}:${route.operator}`, route]),
      );
      for (const row of userProviderRows.rows) {
        const country = row.country.toUpperCase();
        const operator = row.operator.toUpperCase();
        const type = row.type.toUpperCase() as "DEPOSIT" | "WITHDRAWAL";
        const selectedProvider = row.provider.toUpperCase();
        if (selectedProvider === "ACCOUNTPE") {
          const ready = type === "DEPOSIT" ? isAccountPePayinConfigured() : isAccountPePayoutConfigured();
          if (ready && await getAccountPeMethod(country, operator).catch(() => null)) {
            addRow({ country, operator, type }, selectedProvider);
          }
        } else if (selectedProvider === "PAYDUNYA") {
          const ready = type === "DEPOSIT" ? isPaydunyaSoftPayConfigured() : isPaydunyaConfigured("WITHDRAWAL");
          if (ready && getPaydunyaChannel(country, operator, type)) {
            addRow({ country, operator, type }, selectedProvider);
          }
        } else if (selectedProvider === "MESOMB") {
          if (meSombAvailableCountries.includes(country) && getMeSombService(country, operator)) {
            addRow({ country, operator, type }, selectedProvider);
          }
        } else if (selectedProvider === "AFRIBAPAY") {
          const ready = type === "DEPOSIT" ? afribaPayConfiguredForDeposit : afribaPayConfiguredForWithdrawal;
          const route = afribaRoutesByKey.get(`${country}:${operator}`);
          if (ready && route && (type === "DEPOSIT" ? route.supportsPayin : route.supportsPayout)) {
            addRow({ country, operator, type }, selectedProvider, route);
          }
        }
      }
    }

    return map;
}

export type CustomerOperatorAvailability = Record<string, {
  countryName: string;
  countryFlag: string | null;
  operatorNames: Record<string, string>;
  deposit: string[];
  withdrawal: string[];
  otp: Record<string, { required: boolean; mode: string | null; ussdCode: string | null }>;
  bankTransfer: string[];
  beneficiaryName: string[];
}>;

export function toCustomerOperatorAvailability(
  internal: Awaited<ReturnType<typeof getAvailableOperatorMap>>,
): CustomerOperatorAvailability {
  return Object.fromEntries(
    Object.entries(internal).map(([country, routes]) => {
      const bankTransfer: string[] = [];
      const beneficiaryName: string[] = [];
      const otp = { ...routes.otp };
      for (const [key, providers] of Object.entries(routes.providers)) {
        const [operator, type] = key.split(":");
        if (operator === "BANK_TRANSFER" && providers.includes("ACCOUNTPE")) bankTransfer.push(key);
        if (type === "WITHDRAWAL" && providers.includes("ACCOUNTPE")) beneficiaryName.push(key);
        if (providers.includes("PAYDUNYA")) {
          const required = paydunyaSoftPayRequiresOtp(country, operator);
          otp[key] = {
            required,
            mode: required ? "USSD" : null,
            ussdCode: required ? "#144*82#" : null,
          };
        }
      }
      return [country, {
        countryName: routes.countryName,
        countryFlag: routes.countryFlag,
        operatorNames: routes.operatorNames,
        deposit: routes.deposit,
        withdrawal: routes.withdrawal,
        otp,
        bankTransfer,
        beneficiaryName,
      }];
    }),
  );
}

// Public route catalogue. Keep internal provider identities out of customer responses.
router.get("/available-operators", publicReadRateLimit, async (_req, res) => {
  try {
    res.json({ available: toCustomerOperatorAvailability(await getAvailableOperatorMap()) });
  } catch (err) {
    console.error("Public Afribapay route catalogue unavailable", err);
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue Afribapay est temporairement indisponible.",
    });
  }
});

// Master country/operator metadata comes from the database, independently of provider availability.
router.get("/country-operator-catalog", authMiddleware, publicReadRateLimit, async (req: AuthRequest, res) => {
  try {
    const result = await pgQuery<CountryOperatorCatalogRow>(
      `SELECT
        country_code AS code,
        country_name AS name,
        flag,
        dial_code AS dialCode,
        currency,
        minimum_amount AS minAmount,
        operators,
        sort_order AS sortOrder
      FROM country_operator_catalog
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, country_code ASC`,
    );
    res.json({ countries: normalizeCountryOperatorCatalog(result.rows) });
  } catch (err) {
    req.log.error({ err }, "Get country/operator catalog error");
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "La liste des pays et des opérateurs est indisponible.",
    });
  }
});

// Authenticated account view returns route features, not internal provider identities.
router.get("/my-available-operators", authMiddleware, publicReadRateLimit, async (req: AuthRequest, res) => {
  try {
    res.json({ available: toCustomerOperatorAvailability(await getAvailableOperatorMap(req.userId)) });
  } catch (err) {
    req.log.error({ err }, "Get account-specific operator routes error");
    res.status(503).json({
      error: "CatalogUnavailable",
      message: "Le catalogue Afribapay est temporairement indisponible.",
    });
  }
});

// GET /services/card-available — countries/currencies that support card payment via e-nkap
router.get("/card-available", publicReadRateLimit, async (_req, res) => {
  try {
    const result = await db.execute<{ country: string; currency: string }>(
      sql`SELECT DISTINCT country, currency FROM maviance_services WHERE type = 'CARD' AND active = true`
    ).catch(() => ({ rows: [] as Array<{ country: string; currency: string }> }));
    res.json({ available: result.rows });
  } catch {
    res.json({ available: [] });
  }
});

export default router;
