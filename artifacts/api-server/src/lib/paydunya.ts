import { createHash, timingSafeEqual } from "node:crypto";
import { CURRENCY_MAP } from "../services/feeService";

export type PaydunyaOperation = "DEPOSIT" | "WITHDRAWAL";
export type PaydunyaFinalStatus = "SUCCESS" | "FAILED";
export type PaydunyaMode = "sandbox" | "live";

export interface PaydunyaInvoice {
  response_code?: string;
  response_text?: string;
  description?: string;
  token?: string;
  [key: string]: unknown;
}

export interface PaydunyaInvoiceStatus {
  response_code?: string;
  response_text?: string;
  hash?: string;
  status?: string;
  invoice?: {
    token?: string;
    total_amount?: number | string;
    [key: string]: unknown;
  };
  custom_data?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PaydunyaDisbursementStatus {
  response_code?: string;
  response_text?: string;
  hash?: string;
  status?: string;
  token?: string;
  amount?: number | string;
  withdraw_mode?: string;
  disburse_id?: string;
  transaction_id?: string;
  [key: string]: unknown;
}

export interface PaydunyaDisbursementInvoice {
  response_code?: string;
  response_text?: string;
  disburse_token?: string;
  [key: string]: unknown;
}

const DEPOSIT_CHANNELS: Record<string, Record<string, string>> = {
  BJ: { MTN: "mtn-benin", MOOV: "moov-benin" },
  BF: { ORANGE: "orange-money-burkina", MOOV: "moov-burkina-faso" },
  CM: { MTN: "mtn-cameroun" },
  CI: {
    MTN: "mtn-ci",
    ORANGE: "orange-money-ci",
    MOOV: "moov-ci",
    WAVE: "wave-ci",
  },
  ML: { ORANGE: "orange-money-mali", MOOV: "moov-ml" },
  SN: {
    ORANGE: "orange-money-senegal",
    FREE: "free-money-senegal",
    WAVE: "wave-senegal",
  },
  TG: { TOGOCEL: "t-money-togo", MOOV: "moov-togo" },
};

const WITHDRAWAL_MODES: Record<string, Record<string, string>> = {
  BJ: { MTN: "mtn-benin", MOOV: "moov-benin" },
  BF: { ORANGE: "orange-money-burkina", MOOV: "moov-burkina-faso" },
  CI: {
    MTN: "mtn-ci",
    ORANGE: "orange-money-ci",
    MOOV: "moov-ci",
    WAVE: "wave-ci",
  },
  ML: { ORANGE: "orange-money-mali" },
  SN: {
    ORANGE: "orange-money-senegal",
    FREE: "free-money-senegal",
    WAVE: "wave-senegal",
  },
  TG: { TOGOCEL: "t-money-togo", MOOV: "moov-togo" },
};

const COUNTRY_DIAL_CODES: Record<string, string> = {
  BJ: "229",
  BF: "226",
  CM: "237",
  CI: "225",
  ML: "223",
  SN: "221",
  TG: "228",
};
const OPTIONAL_TRUNK_ZERO_COUNTRIES = new Set(["BF", "CM", "ML", "SN", "TG"]);

const PAYDUNYA_API_ORIGIN = "https://app.paydunya.com";
const REQUEST_TIMEOUT_MS = 15_000;

export class PaydunyaApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly responseCode?: string,
  ) {
    super(message);
    this.name = "PaydunyaApiError";
  }
}

export function getPaydunyaMode(): PaydunyaMode {
  return process.env["PAYDUNYA_MODE"]?.toLowerCase() === "live" ? "live" : "sandbox";
}

export function isPaydunyaConfigured(operation: PaydunyaOperation): boolean {
  const hasKeys = Boolean(
    process.env["PAYDUNYA_MASTER_KEY"]?.trim() &&
    process.env["PAYDUNYA_PRIVATE_KEY"]?.trim() &&
    process.env["PAYDUNYA_TOKEN"]?.trim(),
  );
  if (!hasKeys) return false;
  // PayDunya's published API PUSH documentation only specifies live endpoints.
  return operation === "DEPOSIT" || getPaydunyaMode() === "live";
}

export function getPaydunyaChannel(
  country: string,
  operator: string,
  operation: PaydunyaOperation,
): string | null {
  const normalizedCountry = country.toUpperCase();
  const normalizedOperator = operator.toUpperCase();
  if (operation === "DEPOSIT") {
    return DEPOSIT_CHANNELS[normalizedCountry]?.[normalizedOperator] ?? null;
  }
  if (CURRENCY_MAP[normalizedCountry as keyof typeof CURRENCY_MAP] !== "XOF") {
    return null;
  }
  return WITHDRAWAL_MODES[normalizedCountry]?.[normalizedOperator] ?? null;
}

export function getPaydunyaWithdrawalMode(country: string, operator: string): string | null {
  return getPaydunyaChannel(country, operator, "WITHDRAWAL");
}

export function normalizePaydunyaPhone(phone: string, country: string): string {
  const dialCode = COUNTRY_DIAL_CODES[country.toUpperCase()];
  if (!dialCode) throw new PaydunyaApiError("PayDunya ne prend pas en charge ce pays.", 400, "UNSUPPORTED_COUNTRY");

  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  const local = digits.startsWith(dialCode) ? digits.slice(dialCode.length) : digits;
  const accountAlias = OPTIONAL_TRUNK_ZERO_COUNTRIES.has(country.toUpperCase())
    ? local.replace(/^0/, "")
    : local;
  if (!/^\d{6,15}$/.test(accountAlias)) {
    throw new PaydunyaApiError("Le numéro Mobile Money ne respecte pas le format attendu.", 400, "INVALID_PHONE");
  }
  return accountAlias;
}

export function verifyPaydunyaHash(hash: unknown, masterKey = process.env["PAYDUNYA_MASTER_KEY"]): boolean {
  if (typeof hash !== "string" || !masterKey?.trim() || !/^[a-f0-9]{128}$/i.test(hash)) return false;
  const expected = createHash("sha512").update(masterKey).digest();
  const provided = Buffer.from(hash, "hex");
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export function paydunyaFinalStatus(status: unknown): PaydunyaFinalStatus | null {
  const normalized = String(status ?? "").trim().toLowerCase();
  if (["success", "completed"].includes(normalized)) return "SUCCESS";
  if (["failed", "cancelled", "canceled"].includes(normalized)) return "FAILED";
  return null;
}

export function parsePaydunyaCallback(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const root = body as Record<string, unknown>;
  const nested = root["data"];
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    return nested as Record<string, unknown>;
  }
  if (typeof nested === "string") {
    try {
      const parsed: unknown = JSON.parse(nested);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : null;
    } catch {
      return null;
    }
  }
  return root;
}

function getBasePath(): string {
  return getPaydunyaMode() === "live" ? "/api" : "/sandbox-api";
}

function getHeaders(): Record<string, string> {
  const masterKey = process.env["PAYDUNYA_MASTER_KEY"]?.trim();
  const privateKey = process.env["PAYDUNYA_PRIVATE_KEY"]?.trim();
  const token = process.env["PAYDUNYA_TOKEN"]?.trim();
  if (!masterKey || !privateKey || !token) {
    throw new PaydunyaApiError("PayDunya n’est pas configuré.", 503, "NOT_CONFIGURED");
  }
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    "PAYDUNYA-MASTER-KEY": masterKey,
    "PAYDUNYA-PRIVATE-KEY": privateKey,
    "PAYDUNYA-TOKEN": token,
  };
}

async function requestPaydunya<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const isPayoutPath = path.startsWith("/v2/disburse/");
  if (isPayoutPath && getPaydunyaMode() !== "live") {
    throw new PaydunyaApiError("Les retraits PayDunya ne sont activés qu’en mode production.", 503, "PAYOUT_LIVE_REQUIRED");
  }
  const response = await fetch(`${PAYDUNYA_API_ORIGIN}${getBasePath()}${path}`, {
    ...init,
    headers: { ...getHeaders(), ...(init.headers ?? {}) },
    signal: init.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  const responseCode = String(body["response_code"] ?? "");
  if (!response.ok || (responseCode && responseCode !== "00")) {
    const message = String(body["response_text"] ?? body["description"] ?? "La requête PayDunya a échoué.");
    throw new PaydunyaApiError(message, response.status, responseCode || undefined);
  }
  return body as T;
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return requestPaydunya<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export async function createPaydunyaInvoice(input: {
  amount: number;
  channel: string;
  description: string;
  reference: string;
  transactionId: number;
  customer?: { name?: string | null; email?: string | null; phone?: string | null };
}): Promise<{ token: string; paymentLink: string }> {
  if (!isPaydunyaConfigured("DEPOSIT")) {
    throw new PaydunyaApiError("Configurez les trois clés PayDunya avant d’activer les dépôts.", 503, "NOT_CONFIGURED");
  }
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new PaydunyaApiError("PayDunya exige un montant entier et positif pour les dépôts.", 400, "INVALID_AMOUNT");
  }
  const callbackBase = (process.env["PAYDUNYA_CALLBACK_BASE_URL"] ?? "https://api.yookpay.com").replace(/\/+$/, "");
  const returnBase = (process.env["PAYDUNYA_RETURN_BASE_URL"] ?? "https://backoffice-ashtech.yookpay.com").replace(/\/+$/, "");
  const callbackUrl = new URL("/api/ipn/paydunya", callbackBase).toString();
  const returnUrl = new URL("/api/ipn/paydunya/return", callbackBase).toString();
  const cancelUrl = new URL("/transactions", returnBase).toString();
  const result = await postJson<PaydunyaInvoice>("/v1/checkout-invoice/create", {
    invoice: {
      total_amount: input.amount,
      description: input.description.slice(0, 250),
      channels: [input.channel],
      customer: {
        ...(input.customer?.name ? { name: input.customer.name } : {}),
        ...(input.customer?.email ? { email: input.customer.email } : {}),
        ...(input.customer?.phone ? { phone: input.customer.phone } : {}),
      },
    },
    store: { name: "YookPay" },
    custom_data: { yookpayReference: input.reference, yookpayTransactionId: input.transactionId },
    actions: { callback_url: callbackUrl, return_url: returnUrl, cancel_url: cancelUrl },
  });

  const token = typeof result.token === "string" ? result.token.trim() : "";
  const paymentLink = typeof result.response_text === "string" ? result.response_text.trim() : "";
  if (!token || !paymentLink) {
    throw new PaydunyaApiError("PayDunya n’a pas retourné de lien de paiement valide.", 502, "INVALID_INVOICE_RESPONSE");
  }
  let paymentUrl: URL;
  try {
    paymentUrl = new URL(paymentLink);
  } catch {
    throw new PaydunyaApiError("PayDunya a retourné un lien de paiement invalide.", 502, "INVALID_CHECKOUT_URL");
  }
  const hostname = paymentUrl.hostname.toLowerCase();
  if (paymentUrl.protocol !== "https:" ||
      !(hostname === "paydunya.com" || hostname.endsWith(".paydunya.com") || hostname === "pydu.me")) {
    throw new PaydunyaApiError("PayDunya a retourné un domaine de paiement non autorisé.", 502, "INVALID_CHECKOUT_HOST");
  }
  return { token, paymentLink: paymentUrl.toString() };
}

export function getPaydunyaInvoiceStatus(token: string): Promise<PaydunyaInvoiceStatus> {
  if (!/^[a-z0-9_-]{5,120}$/i.test(token)) {
    throw new PaydunyaApiError("Référence de paiement PayDunya invalide.", 400, "INVALID_TOKEN");
  }
  return requestPaydunya<PaydunyaInvoiceStatus>(
    `/v1/checkout-invoice/confirm/${encodeURIComponent(token)}`,
    { method: "GET" },
  );
}

export function createPaydunyaDisbursement(input: {
  accountAlias: string;
  amount: number;
  withdrawMode: string;
  callbackUrl?: string;
}): Promise<PaydunyaDisbursementInvoice> {
  if (!isPaydunyaConfigured("WITHDRAWAL")) {
    throw new PaydunyaApiError("Configurez PayDunya en mode production avant d’activer les retraits.", 503, "NOT_CONFIGURED");
  }
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new PaydunyaApiError("PayDunya exige un montant entier en XOF pour les retraits.", 400, "INVALID_AMOUNT");
  }
  const callbackBase = (process.env["PAYDUNYA_CALLBACK_BASE_URL"] ?? "https://api.yookpay.com").replace(/\/+$/, "");
  const callbackUrl = input.callbackUrl ?? new URL("/api/ipn/paydunya", callbackBase).toString();
  return postJson<PaydunyaDisbursementInvoice>("/v2/disburse/get-invoice", {
    account_alias: input.accountAlias,
    amount: input.amount,
    withdraw_mode: input.withdrawMode,
    callback_url: callbackUrl,
  });
}

export function submitPaydunyaDisbursement(input: {
  disburseToken: string;
  reference: string;
}): Promise<PaydunyaDisbursementStatus> {
  return postJson<PaydunyaDisbursementStatus>("/v2/disburse/submit-invoice", {
    disburse_invoice: input.disburseToken,
    disburse_id: input.reference,
  });
}

export function getPaydunyaDisbursementStatus(disburseToken: string): Promise<PaydunyaDisbursementStatus> {
  if (!disburseToken.trim() || disburseToken.length > 120) {
    throw new PaydunyaApiError("Référence de retrait PayDunya invalide.", 400, "INVALID_TOKEN");
  }
  return postJson<PaydunyaDisbursementStatus>("/v2/disburse/check-status", {
    disburse_invoice: disburseToken,
  });
}
