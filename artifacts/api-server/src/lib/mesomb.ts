import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const API_ORIGIN = "https://api.mesomb.com";
const API_PAYMENT_PATH = "/v1.1/payment";
const MESOMB_ENVIRONMENT = "live";
const PAYMENT_SERVICE = "payment";
const REQUEST_TIMEOUT_MS = 15_000;

export type MeSombOperation = "DEPOSIT" | "WITHDRAWAL";
export type MeSombFinalStatus = "SUCCESS" | "FAILED";
export type MeSombService =
  | "AIRTEL"
  | "HALOTEL"
  | "MESOMB"
  | "MOOV"
  | "MTN"
  | "ORANGE"
  | "TNM"
  | "VODACOM"
  | "WAVE"
  | "YAS"
  | "ZAMTEL"
  | "MPESA";

export interface MeSombTransaction {
  pk?: string;
  status?: string;
  type?: string;
  amount?: number | string;
  fees?: number | string;
  trxamount?: number | string;
  b_party?: string | null;
  message?: string | null;
  service?: string;
  reference?: string;
  country?: string;
  currency?: string;
  [key: string]: unknown;
}

export interface MeSombOperationResponse {
  success?: boolean;
  message?: string | null;
  status?: string;
  redirect?: string | null;
  transaction?: MeSombTransaction | null;
  [key: string]: unknown;
}

export class MeSombApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string,
    public readonly diagnosticCode?: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = "MeSombApiError";
  }
}

const DOCUMENTED_COUNTRIES = new Set([
  "CM", "NG", "BJ", "BF", "CG", "CD", "GA", "CI", "MW",
  "RW", "SN", "SL", "TZ", "UG", "ZM", "KE",
]);

const SERVICE_BY_OPERATOR: Partial<Record<string, MeSombService>> = {
  AIRTEL: "AIRTEL",
  HALOTEL: "HALOTEL",
  MESOMB: "MESOMB",
  MOOV: "MOOV",
  MPESA: "MPESA",
  MTN: "MTN",
  ORANGE: "ORANGE",
  TNM: "TNM",
  VODACOM: "VODACOM",
  WAVE: "WAVE",
  YAS: "YAS",
  ZAMTEL: "ZAMTEL",
};

export function getMeSombService(country: string, operator: string): MeSombService | null {
  const normalizedCountry = country.trim().toUpperCase();
  const normalizedOperator = operator.trim().toUpperCase();
  if (!DOCUMENTED_COUNTRIES.has(normalizedCountry)) return null;
  if (normalizedCountry === "TZ") {
    if (normalizedOperator === "HALO_PESA") return "HALOTEL";
    if (normalizedOperator === "TIGO" || normalizedOperator === "TIGO_PESA") return "YAS";
    if (normalizedOperator === "VOD") return "VODACOM";
  }
  if (["HALO_PESA", "TIGO", "TIGO_PESA", "VOD"].includes(normalizedOperator)) return null;
  return SERVICE_BY_OPERATOR[normalizedOperator] ?? null;
}

export function isMeSombConfigured(): boolean {
  return Boolean(
    process.env.MESOMB_APPLICATION_KEY?.trim() &&
    process.env.MESOMB_ACCESS_KEY?.trim() &&
    process.env.MESOMB_SECRET_KEY?.trim(),
  );
}

function getCredentials() {
  const applicationKey = process.env.MESOMB_APPLICATION_KEY?.trim();
  const accessKey = process.env.MESOMB_ACCESS_KEY?.trim();
  const secretKey = process.env.MESOMB_SECRET_KEY?.trim();
  if (!applicationKey || !accessKey || !secretKey) {
    throw new MeSombApiError(
      "MeSomb n’est pas configuré. Ajoutez les clés d’application, d’accès et secrète.",
      503,
      "NOT_CONFIGURED",
    );
  }
  return { applicationKey, accessKey, secretKey };
}

function encodeCanonicalJson(value: unknown): string {
  return JSON.stringify(value).replace(/[\u007f-\uffff]/g, (character) =>
    `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function encodeQueryPart(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function canonicalQuery(url: URL): string {
  return [...url.searchParams.entries()]
    .map(([key, value]) => [encodeQueryPart(key), encodeQueryPart(value)] as const)
    .sort(([leftKey, leftValue], [rightKey, rightValue]) =>
      leftKey.localeCompare(rightKey) || leftValue.localeCompare(rightValue),
    )
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
}

function scopeFor(date: Date): string {
  const year = date.getUTCFullYear().toString();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}/${PAYMENT_SERVICE}/mesomb_request`;
}

interface SignatureInput {
  method: "GET" | "POST";
  url: URL;
  date: string;
  nonce: string;
  transactionId?: string;
  applicationKey: string;
  accessKey: string;
  secretKey: string;
  operationMode?: "asynchronous" | "synchronous";
  body?: unknown;
}

export function buildMeSombAuthorization(input: SignatureInput): {
  authorization: string;
  signedHeaders: string;
  canonicalRequest: string;
} {
  const timestamp = Number(input.date);
  if (!Number.isSafeInteger(timestamp) || !/^(?:\d{10}|\d{13})$/.test(input.date)) {
    throw new MeSombApiError("Date de signature MeSomb invalide.", 500, "INVALID_SIGNING_DATE");
  }
  const requestDate = new Date(timestamp.toString().length === 10 ? timestamp * 1000 : timestamp);
  const headers: Record<string, string> = {
    host: `${input.url.protocol}//${input.url.host}`,
    "x-mesomb-application": input.applicationKey,
    "x-mesomb-date": input.date,
    "x-mesomb-environment": MESOMB_ENVIRONMENT,
  };
  if (input.method === "POST") {
    headers["content-type"] = "application/json";
    headers["x-mesomb-nonce"] = input.nonce;
    headers["x-mesomb-operationmode"] = input.operationMode ?? "asynchronous";
  }
  if (input.transactionId) {
    headers["x-mesomb-trxid"] = input.transactionId;
  }
  const headerNames = Object.keys(headers).sort();
  const signedHeaders = headerNames.join(";");
  const canonicalHeaders = headerNames
    .map((name) => `${name}:${headers[name]?.trim() ?? ""}`)
    .join("\n");
  const payloadHash = sha256(input.body === undefined ? "{}" : encodeCanonicalJson(input.body));
  const canonicalRequest = [
    input.method,
    encodeURI(input.url.pathname),
    canonicalQuery(input.url),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const scope = scopeFor(requestDate);
  const stringToSign = [
    "HMAC-SHA256",
    input.date,
    scope,
    sha256(canonicalRequest),
  ].join("\n");
  const signature = createHmac("sha256", input.secretKey)
    .update(stringToSign, "utf8")
    .digest("hex");
  return {
    authorization:
      `HMAC-SHA256 Credential=${input.accessKey}/${scope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`,
    signedHeaders,
    canonicalRequest,
  };
}

function safeProviderMessage(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, 220) : fallback;
}

function safeProviderToken(value: unknown, limit: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return cleaned ? cleaned.slice(0, limit) : undefined;
}

async function requestMeSomb<T>(
  method: "GET" | "POST",
  path: string,
  options: {
    body?: Record<string, unknown>;
    operationMode?: "asynchronous" | "synchronous";
    transactionId?: string;
  } = {},
): Promise<T> {
  const credentials = getCredentials();
  const url = new URL(path, API_ORIGIN);
  const date = String(Date.now());
  const nonce = method === "POST" ? randomBytes(24).toString("hex") : "";
  const requestBody = method === "POST"
    ? {
        ...(options.body ?? {}),
        nonce,
        ...(options.operationMode ? { mode: options.operationMode } : {}),
      }
    : undefined;
  const signed = buildMeSombAuthorization({
    method,
    url,
    date,
    nonce,
    transactionId: options.transactionId,
    ...credentials,
    operationMode: options.operationMode,
    body: requestBody,
  });
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-MeSomb-Application": credentials.applicationKey,
    "X-MeSomb-Environment": MESOMB_ENVIRONMENT,
    "X-MeSomb-Date": date,
    Authorization: signed.authorization,
  };
  if (method === "POST") {
    headers["Content-Type"] = "application/json";
    headers["X-MeSomb-Nonce"] = nonce;
    headers["X-MeSomb-OperationMode"] = options.operationMode ?? "asynchronous";
  }
  if (options.transactionId) {
    headers["X-MeSomb-TrxID"] = options.transactionId;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      ...(method === "POST" ? { body: JSON.stringify(requestBody) } : {}),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name);
    throw new MeSombApiError(
      timedOut ? "Le délai de réponse de MeSomb est dépassé." : "Impossible de joindre MeSomb.",
      undefined,
      timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_CONNECTION_FAILED",
    );
  }

  const responseText = await response.text().catch(() => "");
  let payload: unknown = null;
  if (responseText.trim()) {
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch {
      payload = null;
    }
  }
  if (!response.ok || payload === null) {
    const body = payload && typeof payload === "object"
      ? payload as Record<string, unknown>
      : {};
    const message = safeProviderMessage(
      body.details ?? body.detail ?? body.message,
      `MeSomb a refusé la demande (HTTP ${response.status}).`,
    );
    const code = safeProviderToken(body.code, 80);
    const diagnosticCode = safeProviderToken(body.diagnostic_code, 100);
    const requestId = safeProviderToken(
      body.request_id ?? response.headers.get("x-mesomb-request-id"),
      120,
    );
    throw new MeSombApiError(message, response.status, code, diagnosticCode, requestId);
  }
  return payload as T;
}

export async function createMeSombCollect(input: {
  amount: number;
  service: MeSombService;
  country: string;
  currency: string;
  phone: string;
  reference: string;
  customer?: {
    name?: string | null;
    email?: string | null;
  };
}): Promise<MeSombOperationResponse> {
  const localPhone = normalizeMeSombPhone(input.phone, input.country);
  const [firstName, ...lastName] = (input.customer?.name ?? "").trim().split(/\s+/).filter(Boolean);
  const body: Record<string, unknown> = {
    amount: input.amount,
    payer: localPhone,
    service: input.service,
    country: input.country.toUpperCase(),
    currency: input.currency.toUpperCase(),
    fees: true,
    reference: input.reference,
    trxID: input.reference,
  };
  if (input.customer?.name || input.customer?.email) {
    body.customer = {
      ...(input.customer.email ? { email: input.customer.email } : {}),
      ...(firstName ? { first_name: firstName } : {}),
      ...(lastName.length ? { last_name: lastName.join(" ") } : {}),
      phone: localPhone,
      country: input.country.toUpperCase(),
    };
  }
  return requestMeSomb<MeSombOperationResponse>("POST", `${API_PAYMENT_PATH}/collect/`, {
    body,
    operationMode: "asynchronous",
    transactionId: input.reference,
  });
}

export async function createMeSombPayout(input: {
  amount: number;
  service: MeSombService;
  country: string;
  currency: string;
  phone: string;
  reference: string;
  customerName?: string | null;
}): Promise<MeSombOperationResponse> {
  const localPhone = normalizeMeSombPhone(input.phone, input.country);
  const body: Record<string, unknown> = {
    amount: input.amount,
    receiver: localPhone,
    service: input.service,
    country: input.country.toUpperCase(),
    currency: input.currency.toUpperCase(),
    reference: input.reference,
    trxID: input.reference,
  };
  const customerName = input.customerName?.trim();
  if (customerName) {
    const [firstName, ...lastName] = customerName.split(/\s+/);
    body.customer = {
      first_name: firstName,
      ...(lastName.length ? { last_name: lastName.join(" ") } : {}),
      phone: localPhone,
      country: input.country.toUpperCase(),
    };
  }
  return requestMeSomb<MeSombOperationResponse>("POST", `${API_PAYMENT_PATH}/deposit/`, {
    body,
    operationMode: "asynchronous",
    transactionId: input.reference,
  });
}

export async function checkMeSombTransactions(externalReference: string): Promise<MeSombTransaction[]> {
  const query = new URLSearchParams({
    ids: externalReference,
    source: "EXTERNAL",
  });
  return requestMeSomb<MeSombTransaction[]>(
    "GET",
    `${API_PAYMENT_PATH}/transactions/check/?${query.toString()}`,
  );
}

export function normalizeMeSombPhone(phone: string, country: string): string {
  const dialCodes: Record<string, string> = {
    BJ: "229", BF: "226", CM: "237", CG: "242", CD: "243", GA: "241",
    CI: "225", MW: "265", RW: "250", SN: "221", SL: "232", TZ: "255",
    UG: "256", ZM: "260", KE: "254", NG: "234",
  };
  const normalizedCountry = country.trim().toUpperCase();
  const digits = phone.replace(/\D/g, "");
  const dialCode = dialCodes[normalizedCountry];
  let localPhone = digits;
  if (dialCode) {
    const internationalPrefix = `00${dialCode}`;
    if (localPhone.startsWith(internationalPrefix) && localPhone.length > internationalPrefix.length + 5) {
      localPhone = localPhone.slice(internationalPrefix.length);
    } else if (localPhone.startsWith(dialCode) && localPhone.length > dialCode.length + 5) {
      localPhone = localPhone.slice(dialCode.length);
    }
  }
  if (!/^\d{7,15}$/.test(localPhone)) {
    throw new MeSombApiError("Le numéro doit être un numéro local valide pour MeSomb.", 400, "INVALID_PHONE");
  }
  return localPhone;
}

export function getMeSombDocumentedCountries(): string[] {
  // The v1.1 payment docs expose country/service enums on collect and deposit;
  // they do not define a live country catalogue endpoint.
  return [...DOCUMENTED_COUNTRIES];
}

export async function getMeSombAvailableCountries(): Promise<string[]> {
  return isMeSombConfigured() ? getMeSombDocumentedCountries() : [];
}

export async function getMeSombServiceForRoute(
  country: string,
  operator: string,
): Promise<MeSombService | null> {
  const service = getMeSombService(country, operator);
  if (!service) return null;
  const availableCountries = await getMeSombAvailableCountries();
  return availableCountries.includes(country.trim().toUpperCase()) ? service : null;
}

export function meSombFinalStatus(status: unknown): MeSombFinalStatus | null {
  const normalized = String(status ?? "").trim().toUpperCase();
  if (["SUCCESS", "SUCCEEDED"].includes(normalized)) return "SUCCESS";
  if (["FAILED", "REFUNDED"].includes(normalized)) return "FAILED";
  return null;
}

export function isMeSombDefinitiveFailure(error: unknown): boolean {
  if (!(error instanceof MeSombApiError)) return false;
  return typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500 &&
    ![408, 409, 425, 429].includes(error.status);
}

export type MeSombWebhookSignatureFailure =
  | "missing_raw_body"
  | "missing_secret"
  | "missing_signature_header"
  | "missing_timestamp_header"
  | "invalid_signature_timestamp"
  | "timestamp_mismatch"
  | "invalid_signature_format"
  | "timestamp_outside_tolerance"
  | "signature_mismatch";

export function getMeSombWebhookSignatureFailure(input: {
  rawBody: Buffer | undefined;
  signatureHeader: string | string[] | undefined;
  timestampHeader: string | string[] | undefined;
  secret: string | undefined;
  nowSeconds?: number;
}): MeSombWebhookSignatureFailure | null {
  const { rawBody, secret } = input;
  const signatureHeader = Array.isArray(input.signatureHeader)
    ? input.signatureHeader[0]
    : input.signatureHeader;
  const timestampHeader = Array.isArray(input.timestampHeader)
    ? input.timestampHeader[0]
    : input.timestampHeader;
  if (!rawBody?.length) return "missing_raw_body";
  if (!secret?.trim()) return "missing_secret";
  if (!signatureHeader) return "missing_signature_header";
  if (!timestampHeader) return "missing_timestamp_header";

  const parts = new Map(
    signatureHeader.split(",").map((part) => {
      const separator = part.indexOf("=");
      return separator < 0
        ? ["", ""]
        : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
    }),
  );
  const timestamp = parts.get("t") ?? "";
  const received = parts.get("v1") ?? "";
  if (!/^\d{10}$/.test(timestamp)) return "invalid_signature_timestamp";
  if (timestamp !== timestampHeader.trim()) return "timestamp_mismatch";
  if (!/^[0-9a-f]{64}$/i.test(received)) return "invalid_signature_format";
  const nowSeconds = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - Number(timestamp)) > 300) return "timestamp_outside_tolerance";
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody.toString("utf8")}`, "utf8")
    .digest();
  const receivedBytes = Buffer.from(received, "hex");
  return expected.length === receivedBytes.length && timingSafeEqual(expected, receivedBytes)
    ? null
    : "signature_mismatch";
}

export function verifyMeSombWebhookSignature(input: {
  rawBody: Buffer | undefined;
  signatureHeader: string | string[] | undefined;
  timestampHeader: string | string[] | undefined;
  secret: string | undefined;
  nowSeconds?: number;
}): boolean {
  return getMeSombWebhookSignatureFailure(input) === null;
}
