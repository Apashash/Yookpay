import { createHmac, timingSafeEqual } from "crypto";

const ACCOUNTPE_API_BASE = "https://api.accountpe.com";
const METHODS_CACHE_MS = 2 * 60 * 1000;
export const ACCOUNTPE_CATALOG_COUNTRY_CODES = [
  "BJ", "BF", "CM", "CD", "CG", "CI", "GA", "GM", "GH", "GN",
  "KE", "ML", "NE", "NG", "RW", "SN", "TG", "TZ", "UG",
] as const;

// Snapshot of successful AccountPe payout_methods lookups on 2026-11-25.
// The provider codes are retained for admin routing if production cannot read
// the live catalogue; live responses still take precedence for transactions.
export const ACCOUNTPE_VERIFIED_METHODS: Readonly<Record<string, Readonly<Record<string, AccountPePaymentMethod>>>> = Object.freeze({
  BJ: {
    MOOV: { payment_method: "Moov", mobile_format: "0XXXXXXXXX", applicable_mobileno_length: "10" },
    MTN: { payment_method: "MTN", mobile_format: "0XXXXXXXXX", applicable_mobileno_length: "10" },
  },
  BF: {
    MOOV: { payment_method: "Moov", mobile_format: "7XXXXXXX", applicable_mobileno_length: "8" },
    ORANGE: { payment_method: "Orange", mobile_format: "7XXXXXXX", applicable_mobileno_length: "8" },
    TOUCHCASH: { payment_method: "TouchCash", mobile_format: "7XXXXXXX", applicable_mobileno_length: "8" },
  },
  CM: {
    ORANGE: { payment_method: "ORANGE", mobile_format: "2376XXXXXXXX", applicable_mobileno_length: "9" },
    MTN: { payment_method: "MTN", mobile_format: "2376XXXXXXXX", applicable_mobileno_length: "9" },
  },
  CD: {
    AIRTEL: { payment_method: "AIRTEL", mobile_format: "8XXXXXXXX", applicable_mobileno_length: "9" },
    AFRICELL: { payment_method: "AFRIMONEY", mobile_format: "8XXXXXXXX", applicable_mobileno_length: "9" },
    VODACOM: { payment_method: "Mpesa", mobile_format: "8XXXXXXXX", applicable_mobileno_length: "9" },
    ORANGE: { payment_method: "Orange", mobile_format: "8XXXXXXXX", applicable_mobileno_length: "9" },
  },
  CG: { MTN: { payment_method: "MTN" }, AIRTEL: { payment_method: "Airtel" } },
  CI: {
    WAVE: { payment_method: "Wave", mobile_format: "05XXXXXXXX", applicable_mobileno_length: "10" },
    MOOV: { payment_method: "Moov", mobile_format: "01XXXXXXXX", applicable_mobileno_length: "10" },
    MTN: { payment_method: "MTN", mobile_format: "05XXXXXXXX", applicable_mobileno_length: "10" },
    ORANGE: { payment_method: "Orange", mobile_format: "07XXXXXXXX", applicable_mobileno_length: "10" },
  },
  GA: {
    AIRTEL: { payment_method: "Airtel", mobile_format: "09XXXXXXX", applicable_mobileno_length: "9" },
    MOOV: { payment_method: "Moov", mobile_format: "06XXXXXXX", applicable_mobileno_length: "9" },
  },
  GN: {
    MTN: { payment_method: "MTN", mobile_format: "6XXXXXXXX", applicable_mobileno_length: "9" },
    ORANGE: { payment_method: "Orange", mobile_format: "6XXXXXXXX", applicable_mobileno_length: "9" },
  },
  ML: {
    ORANGE: { payment_method: "Orange", mobile_format: "7XXXXXXX", applicable_mobileno_length: "8" },
    MOOV: { payment_method: "Moov", mobile_format: "7XXXXXXX", applicable_mobileno_length: "8" },
    WAVE: { payment_method: "Wave", mobile_format: "7XXXXXXX", applicable_mobileno_length: "8" },
  },
  SN: {
    ORANGE: { payment_method: "Orange", mobile_format: "7XXXXXXXXX", applicable_mobileno_length: "9" },
    FREE: { payment_method: "Free", mobile_format: "7XXXXXXXXX", applicable_mobileno_length: "9" },
    WAVE: { payment_method: "Wave", mobile_format: "7XXXXXXXXX", applicable_mobileno_length: "9" },
  },
  TG: {
    TOGOCEL: { payment_method: "Tmoney", mobile_format: "9XXXXXXX", applicable_mobileno_length: "8" },
    MOOV: { payment_method: "Moov", mobile_format: "9XXXXXXX", applicable_mobileno_length: "8" },
  },
  GH: {
    VODAFONE: { payment_method: "Vodafone", mobile_format: "233XXXXXXXXX", applicable_mobileno_length: "12" },
    MTN: { payment_method: "MTN", mobile_format: "233XXXXXXXXX", applicable_mobileno_length: "12" },
    AIRTEL: { payment_method: "Airtel", mobile_format: "233XXXXXXXXX", applicable_mobileno_length: "12" },
  },
  KE: {
    TKASH: { payment_method: "TKASH", mobile_format: "7XXXXXXXXX", applicable_mobileno_length: "9" },
    MPESA: { payment_method: "MPESA", mobile_format: "7XXXXXXXXX", applicable_mobileno_length: "9" },
    AIRTEL: { payment_method: "AIRTEL", mobile_format: "7XXXXXXXXX", applicable_mobileno_length: "9" },
  },
  NG: {
    BANK_TRANSFER: { payment_method: "All Banks Transfer", mobile_format: "234XXXXXXXXXX", applicable_mobileno_length: "13" },
  },
  RW: { MTN: { payment_method: "MTN" }, AIRTEL: { payment_method: "Airtel" } },
  TZ: {
    TTCL: { payment_method: "TTCL" },
    MPESA: { payment_method: "MPESA", mobile_format: "7XXXXXXXX", applicable_mobileno_length: "9" },
    AIRTEL: { payment_method: "AIRTEL", mobile_format: "6XXXXXXXX", applicable_mobileno_length: "9" },
    TIGO_PESA: { payment_method: "TIGO PESA", mobile_format: "6XXXXXXXX", applicable_mobileno_length: "9" },
    EZY_PESA: { payment_method: "EZY PESA", mobile_format: "XXXXXXXXX", applicable_mobileno_length: "9" },
    HALO_PESA: { payment_method: "HALO PESA", mobile_format: "6XXXXXXXX", applicable_mobileno_length: "9" },
  },
  UG: {
    MTN: { payment_method: "MTN", mobile_format: "7XXXXXXXXX", applicable_mobileno_length: "9" },
    AIRTEL: { payment_method: "AIRTEL", mobile_format: "7XXXXXXXXX", applicable_mobileno_length: "9" },
  },
  NE: { AIRTEL: { payment_method: "Airtel" } },
});

export const ACCOUNTPE_VERIFIED_CATALOG: Readonly<Record<string, readonly string[]>> = Object.freeze(
  Object.fromEntries(
    Object.entries(ACCOUNTPE_VERIFIED_METHODS).map(([country, methods]) => [country, Object.keys(methods)]),
  ),
);

export type AccountPePaymentMethod = {
  payment_method: string;
  mobile_format?: string;
  applicable_mobileno_length?: string | number;
};

type AccountPeEnvelope<T> = {
  data?: T;
  message?: string;
  status?: number;
  payment_link?: string;
  transaction_id?: string;
};

type AccountPeMethodsData = {
  country?: string;
  country_code?: string;
  currency_name?: string;
  currency_code?: string;
  payment_methods?: AccountPePaymentMethod[];
};

export type AccountPePaymentRequest = {
  country_code: string;
  name: string;
  transaction_id: string;
  amount: number;
  email?: string;
  mobile?: string;
  payment_method?: string;
  description?: string;
  pass_digital_charge?: boolean;
  om_otp?: string;
  reason?: string;
  callback_url?: string;
  failed_callback_url?: string;
  source?: string;
};

export type AccountPePaymentResult = {
  data?: {
    id?: number | string;
    transaction_id?: string;
    swychr_reference?: string;
    name?: string;
    email?: string;
    mobile?: string;
    amount?: string | number;
    status?: number | string;
    description?: string;
    created_at?: string;
  };
  payment_link?: string;
  message?: string;
  status?: number;
};

export type AccountPePayoutRequest = {
  country_code: string;
  beneficiary_name: string;
  mobile_no: string;
  amount: number;
  transaction_id: string;
  payment_method: string;
  type: "TRANSFER" | "CASHOUT";
  bank_code?: string;
  account_number?: string;
  bank_name?: string;
  bank_id?: string;
  remarks?: string;
  sender_name?: string;
  sender_email?: string;
  payee_email?: string;
  address?: string;
};

export type AccountPePayoutData = {
  id?: string | number;
  currency?: string;
  status?: string;
  entry?: string;
  transaction_id?: string;
  type?: string;
  amount?: string | number;
  reason?: string;
  counterparty?: {
    mobile_no?: string;
    payment_method?: string;
    account_name?: string;
  };
};

export type AccountPePayoutResult = AccountPeEnvelope<AccountPePayoutData>;
export type AccountPeBank = { name: string; code: string };

export class AccountPeError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "AccountPeError";
  }
}

export function verifyAccountPeWebhookSignature(input: {
  rawBody: Buffer | undefined;
  timestampHeader: string | string[] | undefined;
  signatureHeader: string | string[] | undefined;
  secret: string | undefined;
  nowMs?: number;
}): boolean {
  const { rawBody, timestampHeader, signatureHeader, secret } = input;
  if (!rawBody?.length || !secret?.trim()) return false;
  if (typeof timestampHeader !== "string" || !/^\d{1,12}$/.test(timestampHeader)) return false;
  if (typeof signatureHeader !== "string" || !/^[a-f0-9]{64}$/i.test(signatureHeader)) return false;

  const timestamp = Number(timestampHeader);
  if (!Number.isFinite(timestamp) || Math.abs((input.nowMs ?? Date.now()) / 1000 - timestamp) > 300) return false;

  const expected = createHmac("sha256", secret.trim())
    .update(`${timestampHeader}.${rawBody.toString("utf8")}`)
    .digest();
  const received = Buffer.from(signatureHeader, "hex");
  return received.length === expected.length && timingSafeEqual(expected, received);
}

export function verifyAccountPePayoutWebhookHash(input: {
  hashHeader: string | string[] | undefined;
  expectedHash: string | undefined;
}): boolean {
  const { hashHeader, expectedHash } = input;
  if (typeof hashHeader !== "string" || !expectedHash?.trim()) return false;
  const received = Buffer.from(hashHeader.trim(), "utf8");
  const expected = Buffer.from(expectedHash.trim(), "utf8");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

const methodsCache = new Map<string, { expiresAt: number; value: AccountPeMethodsData }>();
const methodsInFlight = new Map<string, Promise<AccountPeMethodsData>>();

export function isAccountPeConfigured(): boolean {
  return isAccountPePayinConfigured() && isAccountPePayoutConfigured();
}

export function isAccountPePayinConfigured(): boolean {
  return isAccountPeApiKeyConfigured() &&
    Boolean(process.env.ACCOUNTPE_WEBHOOK_SECRET?.trim()) &&
    isAccountPeCallbackConfigured();
}

export function isAccountPePayoutConfigured(): boolean {
  return isAccountPeApiKeyConfigured() &&
    Boolean(process.env.ACCOUNTPE_PAYOUT_WEBHOOK_HASH?.trim());
}

export function isAccountPeApiKeyConfigured(): boolean {
  return Boolean(process.env.ACCOUNTPE_API_KEY?.trim());
}

export function isAccountPeCallbackConfigured(): boolean {
  const callbackBase = process.env.ACCOUNTPE_CALLBACK_BASE_URL ?? process.env.APP_URL;
  return Boolean(callbackBase && /^https:\/\//i.test(callbackBase));
}

function apiKey(): string {
  const key = process.env.ACCOUNTPE_API_KEY?.trim();
  if (!key) throw new AccountPeError("AccountPe n’est pas configuré (ACCOUNTPE_API_KEY manquante).", 503, "NOT_CONFIGURED");
  return key;
}

async function request<T>(path: string, body: unknown): Promise<AccountPeEnvelope<T>> {
  const key = apiKey();
  let response: Response;
  try {
    response = await fetch(`${ACCOUNTPE_API_BASE}${path}`, {
      method: "POST",
      headers: {
        "Api-Key": key,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    const timedOut = error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    throw new AccountPeError(
      timedOut ? "Le délai de réponse d’AccountPe est dépassé." : "Impossible de joindre le serveur AccountPe.",
      502,
      timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_CONNECTION_FAILED",
    );
  }

  const rawBody = await response.text().catch(() => "");
  let payload: AccountPeEnvelope<T> | null = null;
  if (rawBody.trim()) {
    try {
      payload = JSON.parse(rawBody) as AccountPeEnvelope<T>;
    } catch {
      payload = null;
    }
  }

  if (!response.ok || !payload || (typeof payload.status === "number" && payload.status >= 400)) {
    const providerStatus = typeof payload?.status === "number" && payload.status >= 400
      ? payload.status
      : response.status;
    const message =
      extractAccountPeErrorMessage(payload) ??
      extractPlainProviderMessage(rawBody) ??
      `AccountPe a refusé la demande (HTTP ${providerStatus || "inconnu"}).`;
    throw new AccountPeError(message, providerStatus, "PROVIDER_REQUEST_FAILED");
  }
  return payload;
}

function cleanProviderMessage(value: string): string | null {
  const cleaned = value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;
  const normalized = cleaned.toLowerCase().replace(/[.!?]+$/g, "").trim();
  if (
    normalized === "la requête accountpe a échoué" ||
    normalized === "request failed" ||
    normalized === "something went wrong" ||
    normalized === "internal server error"
  ) {
    return null;
  }
  return cleaned.slice(0, 320);
}

function extractAccountPeErrorMessage(value: unknown, depth = 0): string | null {
  if (depth > 5 || value == null) return null;
  if (typeof value === "string") return cleanProviderMessage(value);
  if (Array.isArray(value)) {
    for (const item of value) {
      const message = extractAccountPeErrorMessage(item, depth + 1);
      if (message) return message;
    }
    return null;
  }
  if (typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  for (const key of ["message", "detail", "description", "error_description", "error"]) {
    const message = extractAccountPeErrorMessage(record[key], depth + 1);
    if (message) return message;
  }
  const errors = record.errors;
  if (Array.isArray(errors)) {
    const message = extractAccountPeErrorMessage(errors, depth + 1);
    if (message) return message;
  } else if (errors && typeof errors === "object") {
    for (const fieldErrors of Object.values(errors as Record<string, unknown>)) {
      const message = extractAccountPeErrorMessage(fieldErrors, depth + 1);
      if (message) return message;
    }
  } else if (typeof errors === "string") {
    const message = cleanProviderMessage(errors);
    if (message) return message;
  }
  for (const key of ["data", "response"]) {
    const message = extractAccountPeErrorMessage(record[key], depth + 1);
    if (message) return message;
  }
  return null;
}

function extractPlainProviderMessage(rawBody: string): string | null {
  const trimmed = rawBody.trim();
  if (!trimmed || /^[\[{]/.test(trimmed)) return null;
  return cleanProviderMessage(trimmed);
}

async function fetchPaymentMethods(countryCode: string): Promise<AccountPeMethodsData> {
  const response = await request<AccountPeMethodsData>("/api/payout/payout_methods", {
    country_code: countryCode.toUpperCase(),
  });
  const methods = response.data?.payment_methods;
  if (!Array.isArray(methods)) {
    throw new AccountPeError("AccountPe n’a pas renvoyé la liste des moyens de paiement.", 502, "INVALID_METHODS_RESPONSE");
  }
  return {
    ...response.data!,
    payment_methods: methods.filter(
      (item) => !isExcludedAccountPeMethod(countryCode, item.payment_method),
    ),
  };
}

export async function getAccountPePaymentMethods(countryCode: string): Promise<AccountPeMethodsData> {
  const country = countryCode.toUpperCase();
  const cached = methodsCache.get(country);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const pending = methodsInFlight.get(country);
  if (pending) return pending;

  const lookup = fetchPaymentMethods(country)
    .then((value) => {
      methodsCache.set(country, { value, expiresAt: Date.now() + METHODS_CACHE_MS });
      return value;
    })
    .finally(() => methodsInFlight.delete(country));
  methodsInFlight.set(country, lookup);
  return lookup;
}

function getVerifiedAccountPeMethod(countryCode: string, operator: string): AccountPePaymentMethod | null {
  const country = countryCode.toUpperCase();
  const normalized = normalizeAccountPeMethodName(country, operator);
  return ACCOUNTPE_VERIFIED_METHODS[country]?.[normalized] ?? null;
}

export async function getAccountPeMethod(
  countryCode: string,
  operator: string,
): Promise<AccountPePaymentMethod | null> {
  const normalized = normalizeAccountPeMethodName(countryCode, operator);
  if (EXCLUDED_ACCOUNTPE_METHODS.has(normalized)) return null;
  try {
    const data = await getAccountPePaymentMethods(countryCode);
    return data.payment_methods?.find(
      (item) => normalizeAccountPeMethodName(countryCode, item.payment_method) === normalized,
    ) ?? null;
  } catch {
    // The admin may activate this previously verified list when the live
    // catalogue endpoint is blocked from production. Use only known methods.
    return getVerifiedAccountPeMethod(countryCode, normalized);
  }
}

const EXCLUDED_ACCOUNTPE_METHODS = new Set(["SWYCHPE", "ACCOUNTPE"]);

export function isExcludedAccountPeMethod(countryCode: string, method: string): boolean {
  return EXCLUDED_ACCOUNTPE_METHODS.has(normalizeAccountPeMethodName(countryCode, method));
}

const ACCOUNTPE_METHOD_ALIASES: Record<string, Record<string, string>> = {
  CD: { MPESA: "VODACOM", AFRIMONEY: "AFRICELL" },
  TG: { TMONEY: "TOGOCEL" },
  NG: { ALL_BANKS_TRANSFER: "BANK_TRANSFER" },
};

export function normalizeAccountPeMethodName(countryCode: string, method: string): string {
  const normalized = method.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  return ACCOUNTPE_METHOD_ALIASES[countryCode.toUpperCase()]?.[normalized] ?? normalized;
}

let nigeriaBanksCache: { expiresAt: number; banks: AccountPeBank[] } | null = null;
let nigeriaBanksInFlight: Promise<AccountPeBank[]> | null = null;

export async function getAccountPeNigeriaBanks(): Promise<AccountPeBank[]> {
  if (nigeriaBanksCache && nigeriaBanksCache.expiresAt > Date.now()) {
    return nigeriaBanksCache.banks;
  }
  if (nigeriaBanksInFlight) return nigeriaBanksInFlight;

  nigeriaBanksInFlight = (async () => {
    const response = await fetch(`${ACCOUNTPE_API_BASE}/api/payout/nigeria_banks`, {
      headers: { "Api-Key": apiKey(), Accept: "application/json" },
      signal: AbortSignal.timeout(15_000),
    });
    const payload = await response.json().catch(() => null) as {
      data?: { data?: AccountPeBank[] };
      status?: number;
      message?: string;
    } | null;
    if (!response.ok || payload?.status !== 200 || !Array.isArray(payload.data?.data)) {
      throw new AccountPeError(
        payload?.message ?? "La liste des banques AccountPe n’est pas disponible.",
        payload?.status ?? response.status,
        "BANK_LIST_UNAVAILABLE",
      );
    }
    const banks = payload.data.data.filter(
      (bank): bank is AccountPeBank =>
        typeof bank?.name === "string" && typeof bank?.code === "string",
    );
    nigeriaBanksCache = { banks, expiresAt: Date.now() + 24 * 60 * 60 * 1000 };
    return banks;
  })().finally(() => {
    nigeriaBanksInFlight = null;
  });
  return nigeriaBanksInFlight;
}

const COUNTRY_DIAL_CODES: Record<string, string> = {
  BJ: "229", BF: "226", CM: "237", CD: "243", CG: "242", CI: "225",
  GA: "241", GM: "220", GH: "233", GN: "224", KE: "254", ML: "223", NE: "227",
  NG: "234", RW: "250", SN: "221", TG: "228", TZ: "255", UG: "256",
};

export function normalizeAccountPeMobile(
  phone: string,
  countryCode: string,
  method: AccountPePaymentMethod,
): string {
  const digits = phone.replace(/\D/g, "");
  const country = countryCode.toUpperCase();
  const dialCode = COUNTRY_DIAL_CODES[country] ?? "";
  const format = method.mobile_format?.replace(/\s/g, "");
  const expectedLength = Number(method.applicable_mobileno_length);
  let local = dialCode && digits.startsWith(dialCode) ? digits.slice(dialCode.length) : digits;
  if (local.startsWith("0") && format && !format.startsWith("0") && local.length !== expectedLength) {
    local = local.slice(1);
  }
  if (format?.startsWith("0") && !local.startsWith("0")) local = `0${local}`;

  const formatLength = format?.replace(/X/g, "0").length ?? 0;
  const localFormat = dialCode && format?.startsWith(dialCode) ? format.slice(dialCode.length) : format;
  const localPattern = localFormat?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/X/g, "\\d");
  const fullPattern = format?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/X/g, "\\d");

  const hasInternationalFormat = Boolean(dialCode && format?.startsWith(dialCode)) &&
    Number.isInteger(expectedLength) &&
    expectedLength > 0 &&
    formatLength === expectedLength;
  if (
    Number.isInteger(expectedLength) &&
    expectedLength > 0 &&
    !hasInternationalFormat &&
    local.length !== expectedLength
  ) {
    throw new AccountPeError("Le numéro ne respecte pas le format requis par AccountPe pour ce pays.", 400, "INVALID_MOBILE");
  }
  if (hasInternationalFormat && fullPattern) {
    const international = digits.startsWith(dialCode) ? digits : `${dialCode}${local}`;
    if (!new RegExp(`^${fullPattern}$`).test(international)) {
      throw new AccountPeError("Le numéro ne respecte pas le format requis par AccountPe pour cet opérateur.", 400, "INVALID_MOBILE");
    }
    return international;
  }
  // Some AccountPe country records report a pattern one digit longer than
  // applicable_mobileno_length; trust the explicit expected length in that case.
  const hasConsistentLocalFormat = !Number.isInteger(expectedLength) ||
    expectedLength <= 0 ||
    formatLength === expectedLength;
  if (localPattern && hasConsistentLocalFormat && !new RegExp(`^${localPattern}$`).test(local)) {
    throw new AccountPeError("Le numéro ne respecte pas le format requis par AccountPe pour cet opérateur.", 400, "INVALID_MOBILE");
  }
  if (!format) {
    const normalizedLocal = local.startsWith("0") ? local.slice(1) : local;
    return dialCode ? `${dialCode}${normalizedLocal}` : normalizedLocal;
  }
  return local;
}

export async function createAccountPePaymentRequest(
  input: AccountPePaymentRequest,
): Promise<AccountPePaymentResult> {
  if (!isAccountPePayinConfigured()) {
    throw new AccountPeError(
      "AccountPe Payin requiert la clé API, le secret du webhook et une URL HTTPS publique configurés.",
      503,
      "NOT_CONFIGURED",
    );
  }
  if (!input.name.trim()) {
    throw new AccountPeError("Le nom complet du payeur est requis par AccountPe.", 400, "CUSTOMER_NAME_REQUIRED");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new AccountPeError("Le montant AccountPe doit être supérieur à zéro.", 400, "INVALID_AMOUNT");
  }

  const callbackUrl = input.callback_url ?? process.env.ACCOUNTPE_CALLBACK_BASE_URL ?? process.env.APP_URL;
  if (!callbackUrl || !/^https:\/\//i.test(callbackUrl)) {
    throw new AccountPeError("Configurez une URL publique HTTPS pour les notifications AccountPe.", 503, "CALLBACK_URL_NOT_CONFIGURED");
  }

  const payload: AccountPePaymentRequest = {
    ...input,
    country_code: input.country_code.toUpperCase(),
    transaction_id: input.transaction_id.trim(),
    callback_url: input.callback_url ?? new URL("/api/ipn/accountpe", callbackUrl).toString(),
    failed_callback_url: input.failed_callback_url ?? input.callback_url ?? new URL("/api/ipn/accountpe", callbackUrl).toString(),
    pass_digital_charge: input.pass_digital_charge ?? false,
    source: input.source ?? "YOOKPAY",
  };
  if (payload.country_code === "NG") {
    delete payload.mobile;
    delete payload.payment_method;
  }

  const response = await request<AccountPePaymentResult["data"]>("/api/payin/create_payment_request", payload);
  if (!response.data?.transaction_id || response.data.transaction_id !== payload.transaction_id) {
    throw new AccountPeError("La réponse AccountPe ne correspond pas à la transaction demandée.", 502, "INVALID_PAYMENT_RESPONSE");
  }
  return {
    data: response.data,
    payment_link: response.payment_link,
    message: response.message,
    status: response.status,
  };
}

export async function createAccountPePayout(
  input: AccountPePayoutRequest,
): Promise<AccountPePayoutResult> {
  if (!isAccountPePayoutConfigured()) {
    throw new AccountPeError(
      "AccountPe Payout requiert la clé API et le hash du webhook de retrait configurés.",
      503,
      "NOT_CONFIGURED",
    );
  }
  if (!input.beneficiary_name.trim() || !input.transaction_id.trim() || !input.payment_method.trim()) {
    throw new AccountPeError("Le bénéficiaire, la référence et le moyen de paiement sont obligatoires.", 400, "INVALID_PAYOUT");
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new AccountPeError("Le montant du retrait doit être supérieur à zéro.", 400, "INVALID_AMOUNT");
  }

  const payload = {
    ...input,
    country_code: input.country_code.toUpperCase(),
    transaction_id: input.transaction_id.trim(),
    type: input.type,
  };
  const response = await request<AccountPePayoutData>("/api/payout/create_transaction", payload);
  const returnedId = response.data?.transaction_id ?? response.transaction_id;
  if (returnedId && returnedId.toUpperCase() !== payload.transaction_id.toUpperCase()) {
    throw new AccountPeError("La réponse AccountPe ne correspond pas au retrait demandé.", 502, "INVALID_PAYOUT_RESPONSE");
  }
  if (!response.data) {
    throw new AccountPeError("La réponse AccountPe ne contient pas les données du retrait.", 502, "INVALID_PAYOUT_RESPONSE");
  }
  return response as AccountPePayoutResult;
}

export async function getAccountPePayoutStatus(
  transactionId: string,
): Promise<AccountPeEnvelope<AccountPePayoutData>> {
  return request<AccountPePayoutData>("/api/payout/transaction_status", {
    transaction_id: transactionId,
  });
}

export function accountPePayoutFinalStatus(
  result: AccountPeEnvelope<AccountPePayoutData> | AccountPePayoutData | null | undefined,
): "SUCCESS" | "FAILED" | null {
  const data = result && "data" in result ? result.data : result;
  const status = String(data?.status ?? "").toUpperCase();
  if (status === "SUCCESS") return "SUCCESS";
  if (["FAILED", "REFUNDED", "REJECTED", "DECLINED", "EXPIRED"].includes(status)) return "FAILED";
  return null;
}
