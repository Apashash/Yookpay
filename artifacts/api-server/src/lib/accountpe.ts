import { createHmac, timingSafeEqual } from "crypto";

const ACCOUNTPE_API_BASE = "https://api.accountpe.com";
const METHODS_CACHE_MS = 2 * 60 * 1000;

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

const methodsCache = new Map<string, { expiresAt: number; value: AccountPeMethodsData }>();
const methodsInFlight = new Map<string, Promise<AccountPeMethodsData>>();

export function isAccountPeConfigured(): boolean {
  return isAccountPeApiKeyConfigured() &&
    Boolean(process.env.ACCOUNTPE_WEBHOOK_SECRET?.trim()) &&
    isAccountPeCallbackConfigured();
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
  const response = await fetch(`${ACCOUNTPE_API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Api-Key": apiKey(),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });

  const payload = await response.json().catch(() => null) as AccountPeEnvelope<T> | null;
  if (!response.ok || !payload || (typeof payload.status === "number" && payload.status >= 400)) {
    const message = typeof payload?.message === "string" ? payload.message : "La requête AccountPe a échoué.";
    throw new AccountPeError(message, response.status || payload?.status, "PROVIDER_REQUEST_FAILED");
  }
  return payload;
}

async function fetchPaymentMethods(countryCode: string): Promise<AccountPeMethodsData> {
  const response = await request<AccountPeMethodsData>("/api/payout/payout_methods", {
    country_code: countryCode.toUpperCase(),
  });
  const methods = response.data?.payment_methods;
  if (!Array.isArray(methods)) {
    throw new AccountPeError("AccountPe n’a pas renvoyé la liste des moyens de paiement.", 502, "INVALID_METHODS_RESPONSE");
  }
  return response.data!;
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

export async function getAccountPeMethod(
  countryCode: string,
  operator: string,
): Promise<AccountPePaymentMethod | null> {
  const data = await getAccountPePaymentMethods(countryCode);
  const normalized = operator.trim().toUpperCase();
  return data.payment_methods?.find((item) => item.payment_method.trim().toUpperCase() === normalized) ?? null;
}

const COUNTRY_DIAL_CODES: Record<string, string> = {
  BJ: "229", BF: "226", CM: "237", CD: "243", CG: "242", CI: "225",
  GA: "241", GM: "220", GN: "224", ML: "223", SN: "221", TG: "228",
  GH: "233", KE: "254", NG: "234", RW: "250", TZ: "255", UG: "256",
};

export function normalizeAccountPeMobile(
  phone: string,
  countryCode: string,
  method: AccountPePaymentMethod,
): string {
  const digits = phone.replace(/\D/g, "");
  const dialCode = COUNTRY_DIAL_CODES[countryCode.toUpperCase()];
  let local = dialCode && digits.startsWith(dialCode) ? digits.slice(dialCode.length) : digits;
  const expectedLength = Number(method.applicable_mobileno_length);
  const format = method.mobile_format?.replace(/\s/g, "");
  if (local.startsWith("0") && format && !format.startsWith("0")) {
    if (!Number.isInteger(expectedLength) || local.length !== expectedLength) local = local.slice(1);
  } else if (!local.startsWith("0") && format?.startsWith("0")) {
    local = `0${local}`;
  }
  if (Number.isInteger(expectedLength) && expectedLength > 0 && local.length !== expectedLength) {
    throw new AccountPeError("Le numéro ne respecte pas le format requis par AccountPe pour ce pays.", 400, "INVALID_MOBILE");
  }

  if (format) {
    const pattern = format
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/X/g, "\\d");
    if (!new RegExp(`^${pattern}$`).test(local)) {
      throw new AccountPeError("Le numéro ne respecte pas le format requis par AccountPe pour cet opérateur.", 400, "INVALID_MOBILE");
    }
  }
  return local;
}

export async function createAccountPePaymentRequest(
  input: AccountPePaymentRequest,
): Promise<AccountPePaymentResult> {
  if (!isAccountPeConfigured()) {
    throw new AccountPeError(
      "AccountPe requiert une clé API, un secret webhook et une URL HTTPS publique configurés.",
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
