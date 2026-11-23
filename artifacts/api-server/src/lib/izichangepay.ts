import { createHmac, timingSafeEqual } from "node:crypto";

const PRODUCTION_API_URL = "https://api.pay.izichange.com";
const SANDBOX_API_URL = "https://api.sandbox-pay.izichange.com";
const REQUEST_TIMEOUT_MS = 20_000;

export const USDT_NETWORKS = [
  { assetCode: "USDT.TRC20", label: "TRC-20 (Tron)" },
  { assetCode: "USDT.BEP20", label: "BEP-20 (BNB Smart Chain)" },
  { assetCode: "USDT.ERC20", label: "ERC-20 (Ethereum)" },
  { assetCode: "USDT.POLYGON", label: "Polygon" },
  { assetCode: "USDT.SOL", label: "Solana" },
  { assetCode: "USDT.TON", label: "TON" },
] as const;

export class IziPayApiError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "IziPayApiError";
  }
}

export type IziPaymentIntent = {
  id: string;
  status: string;
  amountRequested?: string;
  currencyRequested?: string;
  totalAmountReceived?: string;
  amountNetMerchant?: string;
  amountEncashed?: string;
  assetCode?: string | null;
  irregularStatus?: string;
  paymentResult?: string;
  depositAddress?: string;
  depositMemo?: string | null;
  memo?: string | null;
  memoType?: string | null;
  amountToSend?: string;
  amountCryptoExpected?: string | null;
  expiresAt?: string;
  paymentLink?: string;
  merchantReference?: string | null;
  [key: string]: unknown;
};

export type IziPayout = {
  id: string;
  status: string;
  payoutType?: string;
  assetCode?: string;
  amount?: string;
  feeAmount?: string;
  destinationAddress?: string;
  destinationMemo?: string | null;
  txHash?: string | null;
  failureReason?: string | null;
  merchantReference?: string | null;
  [key: string]: unknown;
};

export type IziWebhookEvent = {
  event: string;
  timestamp: number;
  data: Record<string, unknown>;
};

function getApiKey(): string {
  const productionKey = process.env.IZIPAY_API_KEY?.trim() ?? "";
  const testKey = process.env.IZIPAY_API_KEY_SANDBOX?.trim()
    || (productionKey.startsWith("sk_test_") ? productionKey : "");
  const isProduction = process.env.NODE_ENV === "production";
  const allowLiveInDevelopment = !isProduction && process.env.IZIPAY_ALLOW_LIVE_IN_DEVELOPMENT === "true";
  const key = isProduction
    ? productionKey
    : testKey || (allowLiveInDevelopment ? productionKey : "");
  if (!key) {
    throw new IziPayApiError(
      isProduction
        ? "IZIPAY_API_KEY n’est pas configurée."
        : "Aucune clé IziChange sandbox n’est configurée pour cet environnement.",
      503,
      "CONFIGURATION_ERROR",
    );
  }
  if (!/^sk_(live|test)_[a-f0-9]{64}$/i.test(key)) {
    throw new IziPayApiError("IZIPAY_API_KEY a un format invalide.", 503, "CONFIGURATION_ERROR");
  }
  if (!isProduction && key.startsWith("sk_live_") && !allowLiveInDevelopment) {
    throw new IziPayApiError("Une clé IziChange de production est bloquée hors de l’environnement production.", 503, "CONFIGURATION_ERROR");
  }
  return key;
}

export function assertIziPayConfigured(): void {
  getApiKey();
}

function getBaseUrl(key: string): string {
  const configured = process.env.IZIPAY_API_BASE_URL?.trim();
  if (configured) {
    let url: URL;
    try {
      url = new URL(configured);
    } catch {
      throw new IziPayApiError("IZIPAY_API_BASE_URL est invalide.", 503, "CONFIGURATION_ERROR");
    }
    if (url.protocol !== "https:") {
      throw new IziPayApiError("IZIPAY_API_BASE_URL doit utiliser HTTPS.", 503, "CONFIGURATION_ERROR");
    }
    return url.toString().replace(/\/+$/, "");
  }
  return key.startsWith("sk_test_") ? SANDBOX_API_URL : PRODUCTION_API_URL;
}

async function requestIziPay<T>(
  path: string,
  options: {
    method?: "GET" | "POST";
    body?: Record<string, unknown>;
    idempotencyKey?: string;
  } = {},
): Promise<T> {
  const key = getApiKey();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${getBaseUrl(key)}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
      signal: controller.signal,
    });
    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
    if (!response.ok) {
      const error = payload && typeof payload === "object"
        ? payload as { message?: unknown; code?: unknown }
        : {};
      const message = typeof error.message === "string"
        ? error.message
        : `IziChange API a répondu avec le code ${response.status}.`;
      const code = typeof error.code === "string" ? error.code : undefined;
      throw new IziPayApiError(message, response.status, code);
    }
    if (payload === null) {
      throw new IziPayApiError("Réponse JSON IziChange vide ou invalide.", 502, "INVALID_RESPONSE");
    }
    return payload as T;
  } catch (error) {
    if (error instanceof IziPayApiError) throw error;
    if (controller.signal.aborted) {
      throw new IziPayApiError("Délai dépassé lors de l’appel à IziChange.", 504, "TIMEOUT");
    }
    throw new IziPayApiError("Impossible de joindre l’API IziChange.", 503, "NETWORK_ERROR");
  } finally {
    clearTimeout(timeout);
  }
}

export function createIziDirectCharge(params: {
  requestedCoin: string;
  amount: string;
  customer: { firstName: string; lastName: string; email: string };
  merchantReference: string;
  metadata?: Record<string, unknown>;
}): Promise<IziPaymentIntent> {
  return requestIziPay<IziPaymentIntent>("/v1/payment-intents/direct", {
    method: "POST",
    idempotencyKey: params.merchantReference,
    body: {
      ...params,
      idempotencyKey: params.merchantReference,
      requestedCurrencyType: "crypto",
      currencyRequested: params.requestedCoin,
    },
  });
}

export function getIziPaymentIntent(id: string): Promise<IziPaymentIntent> {
  return requestIziPay<IziPaymentIntent>(`/v1/payment-intents/${encodeURIComponent(id)}`);
}

export function createIziPayout(params: {
  assetCode: string;
  amount: string;
  destinationAddress: string;
  merchantReference: string;
  feeBearer: "merchant" | "customer";
}): Promise<IziPayout> {
  return requestIziPay<IziPayout>("/v1/payouts", {
    method: "POST",
    idempotencyKey: params.merchantReference,
    body: { ...params, idempotencyKey: params.merchantReference },
  });
}

export function getIziPayout(id: string): Promise<IziPayout> {
  return requestIziPay<IziPayout>(`/v1/payouts/${encodeURIComponent(id)}`);
}

/**
 * Verifies the signed raw body. IziChange retries webhook bodies for up to 24h
 * without changing their timestamp, so old signed deliveries are accepted here;
 * callers must fetch the current payment/payout state and apply changes
 * idempotently before acknowledging them.
 */
export function verifyIziPayWebhook(
  rawBody: Buffer | undefined,
  signatureHeader: string | string[] | undefined,
  timestampHeader: string | string[] | undefined,
): IziWebhookEvent {
  const secret = process.env.IZIPAY_WEBHOOK_SECRET?.trim() ?? "";
  if (!secret) throw new IziPayApiError("IZIPAY_WEBHOOK_SECRET n’est pas configuré.", 503, "CONFIGURATION_ERROR");
  if (!rawBody?.length) throw new IziPayApiError("Corps brut du webhook manquant.", 400, "INVALID_WEBHOOK");

  if (Array.isArray(signatureHeader) || typeof signatureHeader !== "string") {
    throw new IziPayApiError("Signature du webhook manquante ou ambiguë.", 400, "INVALID_WEBHOOK");
  }
  const match = /^sha256=([a-f0-9]{64})$/i.exec(signatureHeader);
  if (!match) throw new IziPayApiError("Format de signature du webhook invalide.", 400, "INVALID_WEBHOOK");

  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const provided = Buffer.from(match[1], "hex");
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    throw new IziPayApiError("Signature du webhook invalide.", 403, "INVALID_SIGNATURE");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    throw new IziPayApiError("Le corps signé du webhook n’est pas un JSON valide.", 400, "INVALID_WEBHOOK");
  }
  if (!payload || typeof payload !== "object") {
    throw new IziPayApiError("Enveloppe du webhook invalide.", 400, "INVALID_WEBHOOK");
  }
  const event = payload as Partial<IziWebhookEvent>;
  if (typeof event.event !== "string" || !event.event || typeof event.timestamp !== "number" || !Number.isFinite(event.timestamp)) {
    throw new IziPayApiError("Événement ou horodatage du webhook invalide.", 400, "INVALID_WEBHOOK");
  }

  if (Array.isArray(timestampHeader)) {
    throw new IziPayApiError("Horodatage webhook ambigu.", 400, "INVALID_WEBHOOK");
  }
  if (typeof timestampHeader === "string" && timestampHeader.trim() !== String(event.timestamp)) {
    throw new IziPayApiError("Horodatage du webhook incohérent.", 400, "INVALID_WEBHOOK");
  }
  if (event.timestamp - Math.floor(Date.now() / 1000) > 60) {
    throw new IziPayApiError("Horodatage du webhook trop éloigné dans le futur.", 400, "INVALID_WEBHOOK");
  }
  if (!event.data || typeof event.data !== "object" || Array.isArray(event.data)) {
    throw new IziPayApiError("Données du webhook invalides.", 400, "INVALID_WEBHOOK");
  }

  return event as IziWebhookEvent;
}
