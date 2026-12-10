import { createHmac, timingSafeEqual } from "node:crypto";

export type AfribapayOperation = "DEPOSIT" | "WITHDRAWAL";
export type AfribapayFinalStatus = "SUCCESS" | "FAILED";
export type AfribapayStatus = AfribapayFinalStatus | "PENDING";
export type AfribapayOtpMode = "MANUAL" | "API";

export interface AfribapayRoute {
  country: string;
  currency: string;
  operator: string;
  taxRatePercent: number | null;
  providerCode: string;
  providerName: string;
  otpRequired: boolean;
  otpMode: AfribapayOtpMode | null;
  ussdCode: string | null;
  supportsPayin: boolean;
  supportsPayout: boolean;
}

export interface AfribapayTransaction {
  status: AfribapayStatus;
  transaction_id?: string;
  order_id?: string;
  operator?: string;
  phone_number?: string;
  original_amount?: number;
  net_amount?: number;
  amount?: number;
  taxes?: number;
  fees?: number;
  fees_taxes_ttc?: number;
  amount_total?: number;
  currency?: string;
  country?: string;
  lang?: string;
  reference_id?: string;
  provider_id?: string;
  provider_link?: string;
  payment_link?: string;
  date_created?: string;
  date_payment?: string | null;
  date_updated?: string;
}

interface AfribapayEnvelope<T> {
  [key: string]: unknown;
  data?: T;
  request_id?: string;
  message?: unknown;
  error?: unknown;
  code?: unknown;
  errors?: unknown;
}

interface AfribapayCatalogOperator {
  operator_code?: string;
  operator_name?: string;
  otp_required?: number | string | boolean;
  ussd_code?: string;
}

interface AfribapayCatalogCurrency {
  currency?: string;
  operators?: AfribapayCatalogOperator[];
}

interface AfribapayCatalogCountry {
  country_code?: string;
  country_name?: string;
  country_flag?: string;
  prefix?: string;
  taxes?: number | string;
  currencies?: Record<string, AfribapayCatalogCurrency>;
}

export class AfribapayApiError extends Error {
  constructor(
    message: string,
    readonly statusCode: number | null,
    readonly requestId?: string,
    readonly providerDetails?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AfribapayApiError";
  }
}

const MAX_PROVIDER_ERROR_DETAILS_CHARS = 4_000;
const SENSITIVE_PROVIDER_FIELD = /(authorization|access.?token|refresh.?token|api.?key|secret|password)/i;

function sanitizeProviderErrorValue(value: unknown, depth = 0): unknown {
  if (depth >= 6) return "[nested response truncated]";
  if (typeof value === "string") {
    return value.length > MAX_PROVIDER_ERROR_DETAILS_CHARS
      ? `${value.slice(0, MAX_PROVIDER_ERROR_DETAILS_CHARS)} [truncated]`
      : value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 25).map((entry) => sanitizeProviderErrorValue(entry, depth + 1));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !SENSITIVE_PROVIDER_FIELD.test(key))
        .slice(0, 50)
        .map(([key, nestedValue]) => [key, sanitizeProviderErrorValue(nestedValue, depth + 1)]),
    );
  }
  return value;
}

export function extractAfribapayProviderErrorDetails(responseBody: unknown): Record<string, unknown> | undefined {
  if (!responseBody || typeof responseBody !== "object" || Array.isArray(responseBody)) return undefined;
  const body = Object.fromEntries(
    Object.entries(responseBody as Record<string, unknown>)
      .filter(([key]) => key !== "request_id" && !SENSITIVE_PROVIDER_FIELD.test(key)),
  );
  if (Object.keys(body).length === 0) return undefined;

  const details = sanitizeProviderErrorValue(body) as Record<string, unknown>;
  const serialized = JSON.stringify(details);
  return serialized.length <= MAX_PROVIDER_ERROR_DETAILS_CHARS
    ? details
    : { responseBody: serialized.slice(0, MAX_PROVIDER_ERROR_DETAILS_CHARS), truncated: true };
}

export function getAfribapayProviderErrorDetails(error: unknown): Record<string, unknown> | null {
  return error instanceof AfribapayApiError ? error.providerDetails ?? null : null;
}

export function afribapaySubmissionFailureMetadata(
  metadata: Record<string, unknown>,
  error: unknown,
): Record<string, unknown> {
  const apiError = error instanceof AfribapayApiError ? error : null;
  const providerDetails = getAfribapayProviderErrorDetails(error);
  return {
    ...metadata,
    afribapaySubmissionStatus: "UNCONFIRMED",
    ...(apiError?.statusCode !== null && apiError?.statusCode !== undefined
      ? { afribapaySubmissionHttpStatus: apiError.statusCode }
      : {}),
    ...(apiError?.requestId ? { afribapaySubmissionRequestId: apiError.requestId } : {}),
    ...(providerDetails ? { afribapaySubmissionError: providerDetails } : {}),
  };
}

export function isAfribapayStatusLookupNotFound(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return false;
  const values = metadata as Record<string, unknown>;
  return Number(values.afribapayStatusLookupHttpStatus) === 404 ||
    String(values.afribapayStatusLookupStatus ?? "").toUpperCase() === "NOT_FOUND";
}

export function afribapayStatusLookupFailureMetadata(
  metadata: Record<string, unknown>,
  error: unknown,
  checkedAt = new Date(),
): Record<string, unknown> {
  const apiError = error instanceof AfribapayApiError ? error : null;
  return {
    ...metadata,
    afribapayStatusLookupStatus: apiError?.statusCode === 404 ? "NOT_FOUND" : "UNAVAILABLE",
    afribapayStatusCheckAttemptedAt: checkedAt.toISOString(),
    ...(apiError?.statusCode !== null && apiError?.statusCode !== undefined
      ? { afribapayStatusLookupHttpStatus: apiError.statusCode }
      : {}),
    ...(apiError?.requestId
      ? { afribapayStatusLookupRequestId: apiError.requestId }
      : {}),
    ...(getAfribapayProviderErrorDetails(error)
      ? { afribapayStatusLookupError: getAfribapayProviderErrorDetails(error) }
      : {}),
  };
}

export function normalizeAfribapayPayoutPhoneNumber(phoneNumber: string): string {
  const digitsOnly = phoneNumber.replace(/\D/g, "");
  if (!digitsOnly) throw new AfribapayApiError("Afribapay payout phone number must contain digits.", 400);
  return digitsOnly;
}

export function parseAfribapayTaxRate(value: unknown): number | null {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return null;
  const rate = Number(value);
  return Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : null;
}

const documentedPayoutRoutes = new Set([
  "CI:ORANGE", "CI:MOOV", "CI:MTN", "CI:WAVE",
  "BF:ORANGE", "BF:MOOV", "BF:WAVE",
  "ML:ORANGE", "ML:MOOV",
  "SN:ORANGE", "SN:FREE", "SN:EXPRESSO", "SN:WAVE",
  "TG:MOOV", "TG:TMONEY",
  "GN:ORANGE", "GN:MTN",
  "CM:ORANGE", "CM:MTN",
  "BJ:MOOV", "BJ:MTN",
  "CD:ORANGE", "CD:AIRTEL", "CD:MPESA", "CD:AFRICELL",
  "NE:AIRTEL",
  "TD:AIRTEL", "TD:MOOV",
  "CG:AIRTEL", "CG:MTN",
  "CF:ORANGE", "CF:TELECEL",
  "GA:AIRTEL", "GA:MOOV",
]);

const documentedPayinOnlyRoutes: Record<string, {
  country: string;
  currency: string;
  providerCode: string;
  providerName: string;
  otpRequired: boolean;
  otpMode: AfribapayOtpMode | null;
}> = {
  "BF:WLIGDICASH": {
    country: "BF",
    currency: "XOF",
    providerCode: "wligdicash",
    providerName: "Wallet LigdiCash",
    otpRequired: true,
    otpMode: "API",
  },
  "CI:DJAMO": {
    country: "CI",
    currency: "XOF",
    providerCode: "djamo",
    providerName: "Djamo",
    otpRequired: false,
    otpMode: null,
  },
  "SN:DJAMO": {
    country: "SN",
    currency: "XOF",
    providerCode: "djamo",
    providerName: "Djamo",
    otpRequired: false,
    otpMode: null,
  },
};

const documentedCountryTaxRates: Readonly<Record<string, number>> = {
  BF: 18,
  BJ: 18,
  CD: 16,
  CI: 18,
  CM: 19.25,
  GA: 18,
  GN: 18,
  ML: 18,
  NE: 18,
  SN: 18,
  TG: 18,
};

function getCountryTaxRate(countryCode: string, entry?: AfribapayCatalogCountry): number | null {
  return parseAfribapayTaxRate(entry?.taxes) ?? documentedCountryTaxRates[countryCode] ?? null;
}

const operatorCodeOverrides: Record<string, string> = {
  TMONEY: "tmoney",
  TOGOCEL: "tmoney",
  WLIGDICASH: "wligdicash",
  DJAMO: "djamo",
  EXPRESSO: "expresso",
};

let tokenCache: { token: string; expiresAt: number; cacheKey: string } | null = null;
let countriesCache: { data: Record<string, AfribapayCatalogCountry>; expiresAt: number } | null = null;

const productionBaseUrls = {
  AFRIBAPAY_API_BASE_URL: "https://api.afribapay.com",
  AFRIBAPAY_PAYOUT_BASE_URL: "https://api-payout.afribapay.com",
} as const;

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new AfribapayApiError(`Afribapay is missing ${name}.`, null);
  return value;
}

function normalizeBaseUrl(name: keyof typeof productionBaseUrls): string {
  const raw = process.env[name]?.trim() ||
    (process.env.NODE_ENV === "production" ? productionBaseUrls[name] : "");
  if (!raw) throw new AfribapayApiError(`Afribapay is missing ${name}.`, null);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new AfribapayApiError(`Afribapay ${name} must be an absolute HTTPS URL.`, null);
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new AfribapayApiError(`Afribapay ${name} must be an absolute HTTPS base URL.`, null);
  }
  return url.toString().replace(/\/+$/, "");
}

export function isAfribapayConfigured(operation?: AfribapayOperation): boolean {
  const required = [
    "AFRIBAPAY_API_USERNAME",
    "AFRIBAPAY_API_KEY",
    "AFRIBAPAY_MERCHANT_KEY",
    "AFRIBAPAY_CALLBACK_URL",
  ];
  if (required.some((name) => !process.env[name]?.trim())) return false;
  try {
    normalizeBaseUrl("AFRIBAPAY_API_BASE_URL");
    if (operation === "WITHDRAWAL") normalizeBaseUrl("AFRIBAPAY_PAYOUT_BASE_URL");
    const callback = new URL(requiredEnv("AFRIBAPAY_CALLBACK_URL"));
    return callback.protocol === "https:" && callback.pathname.endsWith("/api/ipn/afribapay");
  } catch {
    return false;
  }
}

export function getAfribapayCallbackUrl(): string {
  const callbackUrl = new URL(requiredEnv("AFRIBAPAY_CALLBACK_URL"));
  if (callbackUrl.protocol !== "https:" || !callbackUrl.pathname.endsWith("/api/ipn/afribapay")) {
    throw new AfribapayApiError("AFRIBAPAY_CALLBACK_URL must be the public HTTPS Afribapay webhook URL.", null);
  }
  return callbackUrl.toString();
}

export function getAfribapayMerchantKey(): string {
  return requiredEnv("AFRIBAPAY_MERCHANT_KEY");
}

function getApiKey(): string {
  return requiredEnv("AFRIBAPAY_API_KEY");
}

function getProviderCode(operator: string): string {
  const normalized = operator.toUpperCase();
  return operatorCodeOverrides[normalized] ?? normalized.toLowerCase();
}

async function readJson<T>(response: Response): Promise<AfribapayEnvelope<T>> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as AfribapayEnvelope<T>;
  } catch {
    throw new AfribapayApiError(
      "Afribapay returned an invalid JSON response.",
      response.status,
      undefined,
      {
        rawBody: text.slice(0, MAX_PROVIDER_ERROR_DETAILS_CHARS),
        ...(text.length > MAX_PROVIDER_ERROR_DETAILS_CHARS ? { truncated: true } : {}),
      },
    );
  }
}

async function getAccessToken(): Promise<string> {
  const apiBaseUrl = normalizeBaseUrl("AFRIBAPAY_API_BASE_URL");
  const username = requiredEnv("AFRIBAPAY_API_USERNAME");
  const apiKey = getApiKey();
  const cacheKey = `${apiBaseUrl}:${username}`;
  if (tokenCache && tokenCache.cacheKey === cacheKey && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token;
  }

  const response = await fetch(`${apiBaseUrl}/v1/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${username}:${apiKey}`).toString("base64")}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw new AfribapayApiError("Unable to obtain an Afribapay authentication token.", null);
  });
  const envelope = await readJson<{ access_token?: string; expires_in?: number }>(response);
  const accessToken = envelope.data?.access_token;
  const expiresIn = Number(envelope.data?.expires_in);
  if (!response.ok || !accessToken || !Number.isFinite(expiresIn) || expiresIn <= 0) {
    const providerMessage = typeof envelope.message === "string"
      ? envelope.message
      : typeof envelope.error === "string"
        ? envelope.error
        : "Afribapay authentication failed or returned an invalid token.";
    throw new AfribapayApiError(
      providerMessage,
      response.status,
      envelope.request_id,
      extractAfribapayProviderErrorDetails(envelope),
    );
  }
  tokenCache = { token: accessToken, expiresAt: Date.now() + expiresIn * 1000, cacheKey };
  return accessToken;
}

async function request<T>(
  url: string,
  init: RequestInit,
): Promise<AfribapayEnvelope<T>> {
  const token = await getAccessToken();
  const response = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
    signal: init.signal ?? AbortSignal.timeout(20_000),
  }).catch(() => {
    throw new AfribapayApiError("Afribapay request outcome is unknown; reconcile before retrying.", null);
  });
  const envelope = await readJson<T>(response);
  if (!response.ok) {
    const providerMessage = typeof envelope.message === "string"
      ? envelope.message
      : typeof envelope.error === "string"
        ? envelope.error
        : "Afribapay request outcome must be verified.";
    throw new AfribapayApiError(
      providerMessage,
      response.status,
      envelope.request_id,
      extractAfribapayProviderErrorDetails(envelope),
    );
  }
  return envelope;
}

function parseStatus(value: unknown): AfribapayStatus {
  const status = String(value ?? "").trim().toUpperCase();
  if (status === "SUCCESS" || status === "FAILED" || status === "PENDING") return status;
  throw new AfribapayApiError("Afribapay returned an unknown transaction status.", null);
}

export function parseAfribapayTransaction(value: unknown): AfribapayTransaction {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AfribapayApiError("Afribapay transaction response is missing its data object.", null);
  }
  const data = value as Record<string, unknown>;
  return {
    ...(data as unknown as AfribapayTransaction),
    status: parseStatus(data.status),
  };
}

export async function requestAfribapayWalletOtp(input: {
  country: string;
  operator: string;
  phoneNumber: string;
  amount: number;
  currency: string;
}): Promise<{ sent: boolean; message: string }> {
  const route = await getAfribapayRoute(input.country, input.operator, input.currency, "DEPOSIT");
  if (!route?.otpRequired || route.otpMode !== "API") {
    throw new AfribapayApiError("This Afribapay route does not use the wallet OTP endpoint.", 400);
  }
  const apiBaseUrl = normalizeBaseUrl("AFRIBAPAY_API_BASE_URL");
  const envelope = await request<{ status?: string; message?: string; code?: number }>(
    `${apiBaseUrl}/v1/pay/otp`,
    {
      method: "POST",
      body: JSON.stringify({
        operator: route.providerCode,
        country: route.country,
        phone_number: input.phoneNumber,
        amount: input.amount,
        currency: route.currency,
        merchant_key: getAfribapayMerchantKey(),
      }),
    },
  );
  const result = envelope.data;
  if (!result || String(result.status ?? "").toUpperCase() !== "SUCCESS") {
    throw new AfribapayApiError(
      typeof result?.message === "string" ? result.message : "Afribapay did not confirm that the OTP was sent.",
      null,
      envelope.request_id,
    );
  }
  return { sent: true, message: result.message ?? "OTP sent." };
}

export async function createAfribapayPayin(input: {
  country: string;
  operator: string;
  currency: string;
  phoneNumber: string;
  amount: number;
  orderId: string;
  referenceId: string;
  otpCode?: string;
  returnUrl?: string;
  cancelUrl?: string;
}): Promise<AfribapayTransaction> {
  const route = await getAfribapayRoute(input.country, input.operator, input.currency, "DEPOSIT");
  if (!route) throw new AfribapayApiError("Afribapay does not currently list this deposit route.", 400);
  if (route.otpRequired && !input.otpCode) {
    throw new AfribapayApiError("Afribapay requires an OTP for this deposit route.", 400);
  }
  const apiBaseUrl = normalizeBaseUrl("AFRIBAPAY_API_BASE_URL");
  const callbackUrl = getAfribapayCallbackUrl();
  const body: Record<string, unknown> = {
    operator: route.providerCode,
    country: route.country,
    phone_number: input.phoneNumber,
    amount: input.amount,
    currency: route.currency,
    order_id: input.orderId,
    merchant_key: getAfribapayMerchantKey(),
    reference_id: input.referenceId,
    lang: "fr",
    notify_url: callbackUrl,
  };
  if (input.otpCode) body.otp_code = input.otpCode;
  if (input.returnUrl) body.return_url = input.returnUrl;
  if (input.cancelUrl) body.cancel_url = input.cancelUrl;
  const envelope = await request<AfribapayTransaction>(`${apiBaseUrl}/v1/pay/payin`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  const transaction = parseAfribapayTransaction(envelope.data);
  if (transaction.order_id && transaction.order_id !== input.orderId) {
    throw new AfribapayApiError("Afribapay returned a different order ID than the request.", null, envelope.request_id);
  }
  return transaction;
}

export async function createAfribapayPayout(input: {
  country: string;
  operator: string;
  currency: string;
  phoneNumber: string;
  amount: number;
  orderId: string;
  referenceId: string;
}): Promise<AfribapayTransaction> {
  const route = await getAfribapayRoute(input.country, input.operator, input.currency, "WITHDRAWAL");
  if (!route) throw new AfribapayApiError("Afribapay does not document this payout route.", 400);
  const payoutBaseUrl = normalizeBaseUrl("AFRIBAPAY_PAYOUT_BASE_URL");
  const callbackUrl = getAfribapayCallbackUrl();
  const envelope = await request<AfribapayTransaction>(`${payoutBaseUrl}/v1/pay/payout`, {
    method: "POST",
    body: JSON.stringify({
      operator: route.providerCode,
      country: route.country,
      phone_number: normalizeAfribapayPayoutPhoneNumber(input.phoneNumber),
      amount: input.amount,
      currency: route.currency,
      order_id: input.orderId,
      merchant_key: getAfribapayMerchantKey(),
      reference_id: input.referenceId,
      notify_url: callbackUrl,
    }),
  });
  const transaction = parseAfribapayTransaction(envelope.data);
  if (transaction.order_id && transaction.order_id !== input.orderId) {
    throw new AfribapayApiError("Afribapay returned a different order ID than the request.", null, envelope.request_id);
  }
  return transaction;
}

export async function getAfribapayTransactionStatus(input: {
  orderId?: string;
  transactionId?: string;
}): Promise<AfribapayTransaction> {
  if (Boolean(input.orderId) === Boolean(input.transactionId)) {
    throw new AfribapayApiError("Provide exactly one Afribapay transaction identifier.", 400);
  }
  const apiBaseUrl = normalizeBaseUrl("AFRIBAPAY_API_BASE_URL");
  const query = new URLSearchParams(
    input.orderId ? { order_id: input.orderId } : { transaction_id: input.transactionId! },
  );
  const envelope = await request<AfribapayTransaction>(`${apiBaseUrl}/v1/status?${query}`, {
    method: "GET",
  });
  return parseAfribapayTransaction(envelope.data);
}

export async function getAfribapayCountries(
  options: { forceRefresh?: boolean } = {},
): Promise<Record<string, AfribapayCatalogCountry>> {
  if (!options.forceRefresh && countriesCache && countriesCache.expiresAt > Date.now()) {
    return countriesCache.data;
  }
  const apiBaseUrl = normalizeBaseUrl("AFRIBAPAY_API_BASE_URL");
  const envelope = await request<Record<string, AfribapayCatalogCountry>>(
    `${apiBaseUrl}/v1/countries`,
    { method: "GET" },
  );
  if (!envelope.data || typeof envelope.data !== "object" || Array.isArray(envelope.data)) {
    throw new AfribapayApiError("Afribapay countries response is missing its data map.", null, envelope.request_id);
  }
  countriesCache = { data: envelope.data, expiresAt: Date.now() + 5 * 60_000 };
  return countriesCache.data;
}

export async function getAfribapayRoute(
  country: string,
  operator: string,
  currency: string,
  operation: AfribapayOperation,
): Promise<AfribapayRoute | null> {
  const countryCode = country.toUpperCase();
  const operatorCode = operator.toUpperCase();
  const currencyCode = currency.toUpperCase();
  const key = `${countryCode}:${operatorCode}`;
  const payoutAllowed = documentedPayoutRoutes.has(key);

  if (operation === "WITHDRAWAL" && !payoutAllowed) return null;

  const special = documentedPayinOnlyRoutes[key];
  if (special) {
    if (operation === "WITHDRAWAL" || special.currency !== currencyCode) return null;
    return {
      ...special,
      operator: operatorCode,
      taxRatePercent: getCountryTaxRate(countryCode),
      supportsPayin: true,
      supportsPayout: false,
      ussdCode: null,
    };
  }

  const countries = await getAfribapayCountries();
  const entry = countries[countryCode];
  const taxRatePercent = getCountryTaxRate(countryCode, entry);
  const currencyEntry = entry?.currencies?.[currencyCode];
  if (!entry || !currencyEntry) return null;
  const wantedCode = getProviderCode(operatorCode).toLowerCase();
  const match = currencyEntry.operators?.find(
    (item) => String(item.operator_code ?? "").toLowerCase() === wantedCode,
  );
  if (!match) return null;
  const otpRequired = match.otp_required === true ||
    String(match.otp_required ?? "0").trim() === "1";
  return {
    country: countryCode,
    currency: currencyCode,
    operator: operatorCode,
    taxRatePercent,
    providerCode: String(match.operator_code),
    providerName: String(match.operator_name ?? operatorCode),
    otpRequired,
    otpMode: otpRequired ? (operatorCode === "WLIGDICASH" ? "API" : "MANUAL") : null,
    ussdCode: typeof match.ussd_code === "string" ? match.ussd_code : null,
    supportsPayin: true,
    supportsPayout: payoutAllowed,
  };
}

export async function getAfribapayRouteCatalog(
  currencyForCountry: (country: string) => string | undefined,
): Promise<AfribapayRoute[]> {
  const countries = await getAfribapayCountries();
  const routes: AfribapayRoute[] = [];
  for (const [countryCode, country] of Object.entries(countries)) {
    const currency = currencyForCountry(countryCode);
    if (!currency) continue;
    const currencyEntry = country.currencies?.[currency];
    if (!currencyEntry) continue;
    for (const item of currencyEntry.operators ?? []) {
      const providerCode = String(item.operator_code ?? "").toLowerCase();
      const operator = Object.entries(operatorCodeOverrides).find(
        ([, code]) => code === providerCode,
      )?.[0] ?? providerCode.toUpperCase();
      const payout = documentedPayoutRoutes.has(`${countryCode.toUpperCase()}:${operator}`);
      const otpRequired = item.otp_required === true ||
        String(item.otp_required ?? "0").trim() === "1";
      routes.push({
        country: countryCode.toUpperCase(),
        currency: currency.toUpperCase(),
        operator,
        taxRatePercent: getCountryTaxRate(countryCode.toUpperCase(), country),
        providerCode,
        providerName: String(item.operator_name ?? operator),
        otpRequired,
        otpMode: otpRequired ? (operator === "WLIGDICASH" ? "API" : "MANUAL") : null,
        ussdCode: typeof item.ussd_code === "string" ? item.ussd_code : null,
        supportsPayin: true,
        supportsPayout: payout,
      });
    }
  }
  for (const [key, route] of Object.entries(documentedPayinOnlyRoutes)) {
    if (!routes.some((item) => `${item.country}:${item.operator}` === key)) {
      routes.push({
        ...route,
        taxRatePercent: getCountryTaxRate(route.country),
        operator: key.slice(3),
        supportsPayin: true,
        supportsPayout: false,
        ussdCode: null,
      });
    }
  }
  return routes;
}

export function verifyAfribapayWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | string[] | undefined,
  apiKey = process.env["AFRIBAPAY_API_KEY"],
): boolean {
  const received = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  if (!rawBody?.length || !apiKey?.trim() || !received || !/^[a-f\d]{64}$/i.test(received.trim())) {
    return false;
  }
  const expected = createHmac("sha256", apiKey.trim()).update(rawBody).digest();
  const actual = Buffer.from(received.trim(), "hex");
  return actual.length === expected.length && timingSafeEqual(expected, actual);
}

export function resetAfribapayCachesForTests(): void {
  tokenCache = null;
  countriesCache = null;
}
