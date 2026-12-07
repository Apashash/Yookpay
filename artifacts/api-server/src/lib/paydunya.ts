import { createHash, timingSafeEqual } from "node:crypto";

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

export interface PaydunyaSoftPayResult {
  message: string;
  actionLinks: Array<{ label: string; url: string }>;
  qrCodeDataUrl?: string;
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
  TG: { TOGOCEL: "t-money-togo", TMONEY: "t-money-togo", MOOV: "moov-togo" },
};

const WITHDRAWAL_MODES: Record<string, Record<string, string>> = {
  BJ: { MTN: "mtn-benin", MOOV: "moov-benin" },
  BF: { ORANGE: "orange-money-burkina", MOOV: "moov-burkina-faso" },
  // PayDunya's disbursement documentation lists MTN Cameroun as mtn-cameroun.
  CM: { MTN: "mtn-cameroun" },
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
  TG: { TOGOCEL: "t-money-togo", TMONEY: "t-money-togo", MOOV: "moov-togo" },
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

export function isPaydunyaSoftPayConfigured(): boolean {
  return getPaydunyaMode() === "live" && isPaydunyaConfigured("DEPOSIT");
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
  // Withdrawal eligibility is an explicit per-country allowlist; it includes
  // MTN Cameroon (XAF) as well as the documented XOF routes.
  return WITHDRAWAL_MODES[normalizedCountry]?.[normalizedOperator] ?? null;
}

export function getPaydunyaWithdrawalMode(country: string, operator: string): string | null {
  return getPaydunyaChannel(country, operator, "WITHDRAWAL");
}

export function paydunyaSoftPayRequiresOtp(country: string, operator: string): boolean {
  const normalizedCountry = country.toUpperCase();
  const normalizedOperator = operator.toUpperCase();
  return normalizedOperator === "ORANGE" && ["BF", "CI"].includes(normalizedCountry);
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

function paydunyaActionUrls(reference: string): {
  callbackUrl: string;
  returnUrl: string;
  cancelUrl: string;
} {
  const callbackBase = (process.env["PAYDUNYA_CALLBACK_BASE_URL"] ?? "https://api.yookpay.com").replace(/\/+$/, "");
  const returnUrl = new URL("/api/ipn/paydunya/return", callbackBase);
  returnUrl.searchParams.set("reference", reference);
  const cancelUrl = new URL(returnUrl);
  cancelUrl.searchParams.set("cancel", "1");
  return {
    callbackUrl: new URL("/api/ipn/paydunya", callbackBase).toString(),
    returnUrl: returnUrl.toString(),
    cancelUrl: cancelUrl.toString(),
  };
}

export async function createPaydunyaInvoiceToken(input: {
  amount: number;
  description: string;
  reference: string;
  transactionId: number;
  customer?: { name?: string | null; email?: string | null; phone?: string | null };
}): Promise<{ token: string }> {
  if (!isPaydunyaSoftPayConfigured()) {
    throw new PaydunyaApiError(
      "Les dépôts PayDunya SoftPay exigent les clés de production et PAYDUNYA_MODE=live.",
      503,
      "SOFTPAY_LIVE_REQUIRED",
    );
  }
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new PaydunyaApiError("PayDunya exige un montant entier et positif pour les dépôts.", 400, "INVALID_AMOUNT");
  }
  const actionUrls = paydunyaActionUrls(input.reference);
  const result = await postJson<PaydunyaInvoice>("/v1/checkout-invoice/create", {
    invoice: {
      total_amount: input.amount,
      description: input.description.slice(0, 250),
      customer: {
        ...(input.customer?.name ? { name: input.customer.name } : {}),
        ...(input.customer?.email ? { email: input.customer.email } : {}),
        ...(input.customer?.phone ? { phone: input.customer.phone } : {}),
      },
    },
    store: { name: "YookPay" },
    custom_data: { yookpayReference: input.reference, yookpayTransactionId: input.transactionId },
    actions: actionUrls,
  });
  const token = typeof result.token === "string" ? result.token.trim() : "";
  if (!token) {
    throw new PaydunyaApiError("PayDunya n’a pas retourné de jeton de paiement.", 502, "INVALID_INVOICE_RESPONSE");
  }
  return { token };
}

export function buildPaydunyaSoftPayRequest(
  country: string,
  operator: string,
  input: {
    token: string;
    phone: string;
    name: string;
    email: string;
    otp?: string;
  },
): { path: string; body: Record<string, string> } {
  const countryCode = country.toUpperCase();
  const operatorCode = operator.toUpperCase();
  const phone = normalizePaydunyaPhone(input.phone, countryCode);
  const commonToken = { payment_token: input.token };

  if (countryCode === "SN" && operatorCode === "ORANGE") {
    return {
      path: "/v1/softpay/new-orange-money-senegal",
      body: { customer_name: input.name, customer_email: input.email, phone_number: phone, invoice_token: input.token },
    };
  }
  if (countryCode === "SN" && operatorCode === "FREE") {
    return {
      path: "/v1/softpay/free-money-senegal",
      body: { customer_name: input.name, customer_email: input.email, phone_number: phone, ...commonToken },
    };
  }
  if (countryCode === "SN" && operatorCode === "WAVE") {
    return {
      path: "/v1/softpay/wave-senegal",
      body: {
        wave_senegal_fullName: input.name,
        wave_senegal_email: input.email,
        wave_senegal_phone: phone,
        wave_senegal_payment_token: input.token,
      },
    };
  }
  if (countryCode === "CI" && operatorCode === "ORANGE") {
    const otp = input.otp?.trim() ?? "";
    if (!/^\d{4,8}$/.test(otp)) {
      throw new PaydunyaApiError("Saisissez le code de paiement Orange Money (4 à 8 chiffres).", 400, "OTP_REQUIRED");
    }
    return {
      path: "/v1/softpay/orange-money-ci",
      body: {
        orange_money_ci_customer_fullname: input.name,
        orange_money_ci_email: input.email,
        orange_money_ci_phone_number: phone,
        orange_money_ci_otp: otp,
        ...commonToken,
      },
    };
  }
  if (countryCode === "CI" && operatorCode === "MTN") {
    return {
      path: "/v1/softpay/mtn-ci",
      body: {
        mtn_ci_customer_fullname: input.name,
        mtn_ci_email: input.email,
        mtn_ci_phone_number: phone,
        mtn_ci_wallet_provider: "MTNCI",
        ...commonToken,
      },
    };
  }
  if (countryCode === "CI" && operatorCode === "MOOV") {
    return {
      path: "/v1/softpay/moov-ci",
      body: {
        moov_ci_customer_fullname: input.name,
        moov_ci_email: input.email,
        moov_ci_phone_number: phone,
        ...commonToken,
      },
    };
  }
  if (countryCode === "CI" && operatorCode === "WAVE") {
    return {
      path: "/v1/softpay/wave-ci",
      body: {
        wave_ci_fullName: input.name,
        wave_ci_email: input.email,
        wave_ci_phone: phone,
        wave_ci_payment_token: input.token,
      },
    };
  }
  if (countryCode === "BF" && operatorCode === "ORANGE") {
    const otp = input.otp?.trim() ?? "";
    if (!/^\d{4,8}$/.test(otp)) {
      throw new PaydunyaApiError("Saisissez le code de paiement Orange Money (4 à 8 chiffres).", 400, "OTP_REQUIRED");
    }
    return {
      path: "/v1/softpay/orange-money-burkina",
      body: {
        name_bf: input.name,
        email_bf: input.email,
        phone_bf: phone,
        otp_code: otp,
        ...commonToken,
      },
    };
  }
  if (countryCode === "BF" && operatorCode === "MOOV") {
    return {
      path: "/v1/softpay/moov-burkina",
      body: {
        moov_burkina_faso_fullName: input.name,
        moov_burkina_faso_email: input.email,
        moov_burkina_faso_phone_number: phone,
        moov_burkina_faso_payment_token: input.token,
      },
    };
  }
  if (countryCode === "BJ" && operatorCode === "MOOV") {
    return {
      path: "/v1/softpay/moov-benin",
      body: {
        moov_benin_customer_fullname: input.name,
        moov_benin_email: input.email,
        moov_benin_phone_number: phone,
        ...commonToken,
      },
    };
  }
  if (countryCode === "BJ" && operatorCode === "MTN") {
    return {
      path: "/v1/softpay/mtn-benin",
      body: {
        mtn_benin_customer_fullname: input.name,
        mtn_benin_email: input.email,
        mtn_benin_phone_number: phone,
        mtn_benin_wallet_provider: "MTNBENIN",
        ...commonToken,
      },
    };
  }
  if (countryCode === "TG" && ["TOGOCEL", "TMONEY"].includes(operatorCode)) {
    return {
      path: "/v1/softpay/t-money-togo",
      body: { name_t_money: input.name, email_t_money: input.email, phone_t_money: phone, ...commonToken },
    };
  }
  if (countryCode === "TG" && operatorCode === "MOOV") {
    return {
      path: "/v1/softpay/moov-togo",
      body: {
        moov_togo_customer_fullname: input.name,
        moov_togo_email: input.email,
        moov_togo_phone_number: phone,
        ...commonToken,
      },
    };
  }
  if (countryCode === "ML" && operatorCode === "ORANGE") {
    return {
      path: "/v1/softpay/orange-money-mali",
      body: {
        orange_money_mali_customer_fullname: input.name,
        orange_money_mali_email: input.email,
        orange_money_mali_phone_number: phone,
        ...commonToken,
      },
    };
  }
  if (countryCode === "ML" && operatorCode === "MOOV") {
    return {
      path: "/v1/softpay/moov-mali",
      body: {
        moov_ml_customer_fullname: input.name,
        moov_ml_email: input.email,
        moov_ml_phone_number: phone,
        ...commonToken,
      },
    };
  }
  if (countryCode === "CM" && operatorCode === "MTN") {
    return {
      path: "/v1/softpay/mtn-cameroun",
      body: {
        mtn_cameroun_customer_fullname: input.name,
        mtn_cameroun_email: input.email,
        mtn_cameroun_phone_number: phone,
        mtn_cameroun_wallet_provider: "MTNCAMEROUN",
        ...commonToken,
      },
    };
  }
  throw new PaydunyaApiError("PayDunya SoftPay ne prend pas en charge cet opérateur.", 400, "UNSUPPORTED_SOFTPAY_ROUTE");
}

const SOFTPAY_ACTION_HOSTS = [
  "pay.wave.com",
  "p.djamo.com",
  "orangemoneysn.page.link",
  "sugu.orange-sonatel.com",
];

function isAllowedSoftPayActionUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const hostname = url.hostname.toLowerCase();
    return SOFTPAY_ACTION_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

export async function initiatePaydunyaSoftPay(input: {
  country: string;
  operator: string;
  token: string;
  phone: string;
  name: string;
  email: string;
  otp?: string;
}): Promise<PaydunyaSoftPayResult> {
  if (!isPaydunyaSoftPayConfigured()) {
    throw new PaydunyaApiError("PayDunya SoftPay exige des clés de production et PAYDUNYA_MODE=live.", 503, "SOFTPAY_LIVE_REQUIRED");
  }
  const route = buildPaydunyaSoftPayRequest(input.country, input.operator, input);
  const response = await postJson<{
    success?: boolean;
    message?: string;
    url?: string;
    other_url?: Record<string, unknown>;
  }>(route.path, route.body);

  if (response.success !== true) {
    throw new PaydunyaApiError(
      String(response.message ?? "Le fournisseur a refusé la demande de paiement.").slice(0, 500),
      422,
      "SOFTPAY_FAILED",
    );
  }

  const actionLinks: Array<{ label: string; url: string }> = [];
  let qrCodeDataUrl: string | undefined;
  if (typeof response.url === "string") {
    try {
      const url = new URL(response.url);
      if (url.protocol === "https:" && (url.hostname === "paydunya.com" || url.hostname.endsWith(".paydunya.com"))) {
        const qr = url.searchParams.get("data[qrcode]");
        if (qr && /^[A-Za-z0-9+/=]+$/.test(qr) && qr.length < 500_000) {
          qrCodeDataUrl = `data:image/png;base64,${qr}`;
        }
      } else if (isAllowedSoftPayActionUrl(response.url)) {
        actionLinks.push({ label: "Continuer avec l’opérateur", url: url.toString() });
      } else {
        throw new PaydunyaApiError("PayDunya a renvoyé un lien opérateur non autorisé.", 502, "INVALID_SOFTPAY_ACTION_URL");
      }
    } catch (error) {
      if (error instanceof PaydunyaApiError) throw error;
      throw new PaydunyaApiError("PayDunya a renvoyé un lien de paiement invalide.", 502, "INVALID_SOFTPAY_ACTION_URL");
    }
  }

  if (response.other_url && typeof response.other_url === "object") {
    for (const [key, label] of [["om_url", "Ouvrir Orange Money"], ["maxit_url", "Ouvrir Max it"]] as const) {
      const value = response.other_url[key];
      if (typeof value === "string" && isAllowedSoftPayActionUrl(value)) {
        actionLinks.push({ label, url: new URL(value).toString() });
      }
    }
  }

  return {
    message: String(response.message ?? "Confirmez le paiement sur votre téléphone.").slice(0, 500),
    actionLinks,
    ...(qrCodeDataUrl ? { qrCodeDataUrl } : {}),
  };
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
  const actionUrls = paydunyaActionUrls(input.reference);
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
    actions: actionUrls,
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
    throw new PaydunyaApiError("PayDunya exige un montant entier dans la devise de la route de retrait.", 400, "INVALID_AMOUNT");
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
