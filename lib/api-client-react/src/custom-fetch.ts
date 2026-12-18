export type CustomFetchOptions = RequestInit & {
  responseType?: "json" | "text" | "blob" | "auto";
};

export type ErrorType<T = unknown> = ApiError<T>;

export type BodyType<T> = T;

export type AuthTokenGetter = () => Promise<string | null> | string | null;
export type AdminActionPinVerifier = (pin: string) => Promise<string>;
export type AdminActionPinPromptHandler = (
  verify: AdminActionPinVerifier,
) => Promise<string | null>;
export type AdminPanelAccessPinVerifier = (pin: string) => Promise<string>;
export type AdminPanelAccessPinPromptHandler = (
  verify: AdminPanelAccessPinVerifier,
) => Promise<string | null>;

const NO_BODY_STATUS = new Set([204, 205, 304]);
const DEFAULT_JSON_ACCEPT = "application/json, application/problem+json";
const SAFE_FETCH_RETRY_DELAY_MS = 350;
export const ADMIN_ACTION_PIN_TOKEN_HEADER = "x-admin-action-token";
export const ADMIN_PANEL_ACCESS_TOKEN_HEADER = "x-admin-panel-token";

// ---------------------------------------------------------------------------
// Module-level configuration
// ---------------------------------------------------------------------------

let _baseUrl: string | null = null;
let _authTokenGetter: AuthTokenGetter | null = null;
let _csrfToken: string | null = null;
let _csrfTokenPromise: Promise<string> | null = null;
let _adminActionPinPromptHandler: AdminActionPinPromptHandler | null = null;
let _adminPanelAccessPinPromptHandler: AdminPanelAccessPinPromptHandler | null = null;
let _adminPanelAccessToken: string | null = null;
let _adminPanelAccessPromptPromise: Promise<string | null> | null = null;

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const ADMIN_MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

async function fetchWithSafeRetry(
  input: RequestInfo | URL,
  init: RequestInit,
  method: string,
): Promise<Response> {
  const retryInput = isRequest(input) ? input.clone() : input;
  try {
    return await fetch(input, init);
  } catch (error) {
    if (
      !SAFE_METHODS.has(method) ||
      !(error instanceof TypeError) ||
      init.signal?.aborted
    ) {
      throw error;
    }

    await new Promise((resolve) =>
      setTimeout(resolve, SAFE_FETCH_RETRY_DELAY_MS),
    );
    if (init.signal?.aborted) throw error;
    return fetch(retryInput, init);
  }
}

function resolveCsrfUrl(input: RequestInfo | URL): string {
  const requestUrl = resolveUrl(input);
  if (typeof window === "undefined") return "/api/auth/csrf";
  try {
    return new URL("/api/auth/csrf", new URL(requestUrl, window.location.href)).toString();
  } catch {
    return new URL("/api/auth/csrf", window.location.origin).toString();
  }
}

async function ensureCsrfToken(input: RequestInfo | URL): Promise<string> {
  if (_csrfToken) return _csrfToken;
  if (!_csrfTokenPromise) {
    _csrfTokenPromise = (async () => {
      const response = await fetchWithSafeRetry(
        resolveCsrfUrl(input),
        {
          method: "GET",
          credentials: "include",
          headers: { accept: "application/json" },
        },
        "GET",
      );
      if (!response.ok) throw new Error("Unable to initialize the security token.");
      const payload = (await response.json()) as { csrfToken?: unknown };
      if (typeof payload.csrfToken !== "string" || payload.csrfToken.length < 40) {
        throw new Error("The server returned an invalid security token.");
      }
      _csrfToken = payload.csrfToken;
      return payload.csrfToken;
    })();
  }
  try {
    return await _csrfTokenPromise;
  } finally {
    _csrfTokenPromise = null;
  }
}

export function resetCsrfToken(): void {
  _csrfToken = null;
  _csrfTokenPromise = null;
}

/**
 * Set a base URL that is prepended to every relative request URL
 * (i.e. paths that start with `/`).
 *
 * Useful for Expo bundles that need to call a remote API server.
 * Pass `null` to clear the base URL.
 */
export function setBaseUrl(url: string | null): void {
  _baseUrl = url ? url.replace(/\/+$/, "") : null;
}

/**
 * Register a getter that supplies a bearer auth token.  Before every fetch
 * the getter is invoked; when it returns a non-null string, an
 * `Authorization: Bearer <token>` header is attached to the request.
 *
 * Useful for Expo bundles making token-gated API calls.
 * Pass `null` to clear the getter.
 *
 * NOTE: This function should never be used in web applications where session
 * token cookies are automatically associated with API calls by the browser.
 */
export function setAuthTokenGetter(getter: AuthTokenGetter | null): void {
  _authTokenGetter = getter;
}

export function setAdminActionPinPromptHandler(
  handler: AdminActionPinPromptHandler | null,
): void {
  _adminActionPinPromptHandler = handler;
}

export function setAdminPanelAccessPinPromptHandler(
  handler: AdminPanelAccessPinPromptHandler | null,
): void {
  _adminPanelAccessPinPromptHandler = handler;
}

export function setAdminPanelAccessToken(token: string | null): void {
  _adminPanelAccessToken = token;
}

export function getAdminPanelAccessToken(): string | null {
  return _adminPanelAccessToken;
}

function isRequest(input: RequestInfo | URL): input is Request {
  return typeof Request !== "undefined" && input instanceof Request;
}

function resolveMethod(input: RequestInfo | URL, explicitMethod?: string): string {
  if (explicitMethod) return explicitMethod.toUpperCase();
  if (isRequest(input)) return input.method.toUpperCase();
  return "GET";
}

// Use loose check for URL — some runtimes (e.g. React Native) polyfill URL
// differently, so `instanceof URL` can fail.
function isUrl(input: RequestInfo | URL): input is URL {
  return typeof URL !== "undefined" && input instanceof URL;
}

function applyBaseUrl(input: RequestInfo | URL): RequestInfo | URL {
  if (!_baseUrl) return input;
  const url = resolveUrl(input);
  // Only prepend to relative paths (starting with /)
  if (!url.startsWith("/")) return input;

  const absolute = `${_baseUrl}${url}`;
  if (typeof input === "string") return absolute;
  if (isUrl(input)) return new URL(absolute);
  return new Request(absolute, input as Request);
}

function resolveUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (isUrl(input)) return input.toString();
  return input.url;
}

function mergeHeaders(...sources: Array<HeadersInit | undefined>): Headers {
  const headers = new Headers();

  for (const source of sources) {
    if (!source) continue;
    new Headers(source).forEach((value, key) => {
      headers.set(key, value);
    });
  }

  return headers;
}

function getMediaType(headers: Headers): string | null {
  const value = headers.get("content-type");
  return value ? value.split(";", 1)[0].trim().toLowerCase() : null;
}

function isJsonMediaType(mediaType: string | null): boolean {
  return mediaType === "application/json" || Boolean(mediaType?.endsWith("+json"));
}

function isTextMediaType(mediaType: string | null): boolean {
  return Boolean(
    mediaType &&
      (mediaType.startsWith("text/") ||
        mediaType === "application/xml" ||
        mediaType === "text/xml" ||
        mediaType.endsWith("+xml") ||
        mediaType === "application/x-www-form-urlencoded"),
  );
}

// Use strict equality: in browsers, `response.body` is `null` when the
// response genuinely has no content.  In React Native, `response.body` is
// always `undefined` because the ReadableStream API is not implemented —
// even when the response carries a full payload readable via `.text()` or
// `.json()`.  Loose equality (`== null`) matches both `null` and `undefined`,
// which causes every React Native response to be treated as empty.
function hasNoBody(response: Response, method: string): boolean {
  if (method === "HEAD") return true;
  if (NO_BODY_STATUS.has(response.status)) return true;
  if (response.headers.get("content-length") === "0") return true;
  if (response.body === null) return true;
  return false;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function looksLikeJson(text: string): boolean {
  const trimmed = text.trimStart();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

function getStringField(value: unknown, key: string): string | undefined {
  if (!value || typeof value !== "object") return undefined;

  const candidate = (value as Record<string, unknown>)[key];
  if (typeof candidate !== "string") return undefined;

  const trimmed = candidate.trim();
  return trimmed === "" ? undefined : trimmed;
}

function truncate(text: string, maxLength = 300): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function buildErrorMessage(response: Response, data: unknown): string {
  const prefix = `HTTP ${response.status}`;

  if (typeof data === "string") {
    const text = data.trim();
    return text ? `${prefix}: ${truncate(text)}` : prefix;
  }

  const title = getStringField(data, "title");
  const detail = getStringField(data, "detail");
  const message =
    getStringField(data, "message") ??
    getStringField(data, "error_description") ??
    getStringField(data, "error");

  if (title && detail) return `${prefix}: ${title} — ${detail}`;
  if (detail) return `${prefix}: ${detail}`;
  if (message) return `${prefix}: ${message}`;
  if (title) return `${prefix}: ${title}`;

  return prefix;
}

export class ApiError<T = unknown> extends Error {
  readonly name = "ApiError";
  readonly status: number;
  readonly statusText: string;
  readonly data: T | null;
  readonly headers: Headers;
  readonly response: Response;
  readonly method: string;
  readonly url: string;

  constructor(
    response: Response,
    data: T | null,
    requestInfo: { method: string; url: string },
  ) {
    super(buildErrorMessage(response, data));
    Object.setPrototypeOf(this, new.target.prototype);

    this.status = response.status;
    this.statusText = response.statusText;
    this.data = data;
    this.headers = response.headers;
    this.response = response;
    this.method = requestInfo.method;
    this.url = response.url || requestInfo.url;
  }
}

export class ResponseParseError extends Error {
  readonly name = "ResponseParseError";
  readonly status: number;
  readonly statusText: string;
  readonly headers: Headers;
  readonly response: Response;
  readonly method: string;
  readonly url: string;
  readonly rawBody: string;
  readonly cause: unknown;

  constructor(
    response: Response,
    rawBody: string,
    cause: unknown,
    requestInfo: { method: string; url: string },
  ) {
    super(
      `Failed to parse response from ${requestInfo.method} ${response.url || requestInfo.url} ` +
        `(${response.status} ${response.statusText}) as JSON`,
    );
    Object.setPrototypeOf(this, new.target.prototype);

    this.status = response.status;
    this.statusText = response.statusText;
    this.headers = response.headers;
    this.response = response;
    this.method = requestInfo.method;
    this.url = response.url || requestInfo.url;
    this.rawBody = rawBody;
    this.cause = cause;
  }
}

async function parseJsonBody(
  response: Response,
  requestInfo: { method: string; url: string },
): Promise<unknown> {
  const raw = await response.text();
  const normalized = stripBom(raw);

  if (normalized.trim() === "") {
    return null;
  }

  try {
    return JSON.parse(normalized);
  } catch (cause) {
    throw new ResponseParseError(response, raw, cause, requestInfo);
  }
}

async function parseErrorBody(response: Response, method: string): Promise<unknown> {
  if (hasNoBody(response, method)) {
    return null;
  }

  const mediaType = getMediaType(response.headers);

  // Fall back to text when blob() is unavailable (e.g. some React Native builds).
  if (mediaType && !isJsonMediaType(mediaType) && !isTextMediaType(mediaType)) {
    return typeof response.blob === "function" ? response.blob() : response.text();
  }

  const raw = await response.text();
  const normalized = stripBom(raw);
  const trimmed = normalized.trim();

  if (trimmed === "") {
    return null;
  }

  if (isJsonMediaType(mediaType) || looksLikeJson(normalized)) {
    try {
      return JSON.parse(normalized);
    } catch {
      return raw;
    }
  }

  return raw;
}

function getAdminActionPath(url: string): string {
  try {
    const base = typeof window === "undefined" ? "http://localhost" : window.location.href;
    return new URL(url, base).pathname;
  } catch {
    return url.split("?", 1)[0];
  }
}

async function verifyAdminActionPin(
  pin: string,
  scope: { method: string; path: string },
  headers: Headers,
  credentials: RequestCredentials,
): Promise<string> {
  const verifyHeaders = new Headers(headers);
  verifyHeaders.delete(ADMIN_ACTION_PIN_TOKEN_HEADER);
  verifyHeaders.set("content-type", "application/json");
  verifyHeaders.set("accept", DEFAULT_JSON_ACCEPT);
  const verifyUrl = applyBaseUrl("/api/admin/action-pin/verify");
  const response = await fetch(verifyUrl, {
    method: "POST",
    headers: verifyHeaders,
    credentials,
    body: JSON.stringify({ pin, method: scope.method, path: scope.path }),
  });
  if (!response.ok) {
    const errorData = await parseErrorBody(response, "POST");
    throw new Error(
      getStringField(errorData, "message") ?? buildErrorMessage(response, errorData),
    );
  }

  const payload = await parseJsonBody(response, {
    method: "POST",
    url: resolveUrl(verifyUrl),
  });
  const token = getStringField(payload, "actionToken");
  if (!token) throw new Error("Le serveur n’a pas confirmé cette action.");
  return token;
}

async function verifyAdminPanelAccessPin(
  pin: string,
  headers: Headers,
  credentials: RequestCredentials,
): Promise<string> {
  const verifyHeaders = new Headers(headers);
  verifyHeaders.delete(ADMIN_ACTION_PIN_TOKEN_HEADER);
  verifyHeaders.delete(ADMIN_PANEL_ACCESS_TOKEN_HEADER);
  verifyHeaders.set("content-type", "application/json");
  verifyHeaders.set("accept", DEFAULT_JSON_ACCEPT);
  const verifyUrl = applyBaseUrl("/api/admin/access-pin/verify");
  verifyHeaders.set("x-csrf-token", await ensureCsrfToken(verifyUrl));
  const response = await fetch(verifyUrl, {
    method: "POST",
    headers: verifyHeaders,
    credentials,
    body: JSON.stringify({ pin }),
  });
  if (!response.ok) {
    const errorData = await parseErrorBody(response, "POST");
    throw new Error(
      getStringField(errorData, "message") ?? buildErrorMessage(response, errorData),
    );
  }

  const payload = await parseJsonBody(response, {
    method: "POST",
    url: resolveUrl(verifyUrl),
  });
  const token = getStringField(payload, "accessToken");
  if (!token) throw new Error("Le serveur n’a pas confirmé l’accès au panneau.");
  return token;
}

async function requestAdminPanelAccess(
  headers: Headers,
  credentials: RequestCredentials,
): Promise<string | null> {
  if (!_adminPanelAccessPinPromptHandler) return null;
  if (!_adminPanelAccessPromptPromise) {
    _adminPanelAccessPromptPromise = (async () => {
      try {
        const token = await _adminPanelAccessPinPromptHandler!(
          (pin) => verifyAdminPanelAccessPin(pin, headers, credentials),
        );
        if (token) setAdminPanelAccessToken(token);
        return token;
      } finally {
        _adminPanelAccessPromptPromise = null;
      }
    })();
  }
  return _adminPanelAccessPromptPromise;
}

function inferResponseType(response: Response): "json" | "text" | "blob" {
  const mediaType = getMediaType(response.headers);

  if (isJsonMediaType(mediaType)) return "json";
  if (isTextMediaType(mediaType) || mediaType == null) return "text";
  return "blob";
}

async function parseSuccessBody(
  response: Response,
  responseType: "json" | "text" | "blob" | "auto",
  requestInfo: { method: string; url: string },
): Promise<unknown> {
  if (hasNoBody(response, requestInfo.method)) {
    return null;
  }

  const effectiveType =
    responseType === "auto" ? inferResponseType(response) : responseType;

  switch (effectiveType) {
    case "json":
      return parseJsonBody(response, requestInfo);

    case "text": {
      const text = await response.text();
      return text === "" ? null : text;
    }

    case "blob":
      if (typeof response.blob !== "function") {
        throw new TypeError(
          "Blob responses are not supported in this runtime. " +
            "Use responseType \"json\" or \"text\" instead.",
        );
      }
      return response.blob();
  }
}

export async function customFetch<T = unknown>(
  input: RequestInfo | URL,
  options: CustomFetchOptions = {},
): Promise<T> {
  input = applyBaseUrl(input);
  const { responseType = "auto", headers: headersInit, ...init } = options;

  const method = resolveMethod(input, init.method);

  if (init.body != null && (method === "GET" || method === "HEAD")) {
    throw new TypeError(`customFetch: ${method} requests cannot have a body.`);
  }

  const headers = mergeHeaders(isRequest(input) ? input.headers : undefined, headersInit);

  if (
    typeof init.body === "string" &&
    !headers.has("content-type") &&
    looksLikeJson(init.body)
  ) {
    headers.set("content-type", "application/json");
  }

  if (responseType === "json" && !headers.has("accept")) {
    headers.set("accept", DEFAULT_JSON_ACCEPT);
  }
  headers.delete(ADMIN_ACTION_PIN_TOKEN_HEADER);
  if (
    getAdminActionPath(resolveUrl(input)).startsWith("/api/admin/") &&
    _adminPanelAccessToken &&
    !headers.has(ADMIN_PANEL_ACCESS_TOKEN_HEADER)
  ) {
    headers.set(ADMIN_PANEL_ACCESS_TOKEN_HEADER, _adminPanelAccessToken);
  }

  if (!SAFE_METHODS.has(method)) {
    headers.set("x-csrf-token", await ensureCsrfToken(input));
  }

  // Attach bearer token when an auth getter is configured and no
  // Authorization header has been explicitly provided.
  if (_authTokenGetter && !headers.has("authorization")) {
    const token = await _authTokenGetter();
    if (token) {
      headers.set("authorization", `Bearer ${token}`);
    }
  }

  const requestInfo = { method, url: resolveUrl(input) };
  const retryInput = isRequest(input) ? input.clone() : input;

  let response = await fetchWithSafeRetry(
    input,
    {
      ...init,
      method,
      headers,
      credentials: init.credentials ?? "include",
    },
    method,
  );

  if (
    !response.ok &&
    response.status === 428 &&
    _adminPanelAccessPinPromptHandler
  ) {
    const challenge = await parseErrorBody(response.clone(), method);
    const actionPath = getAdminActionPath(requestInfo.url);
    if (
      getStringField(challenge, "code") === "ADMIN_PANEL_PIN_REQUIRED" &&
      actionPath.startsWith("/api/admin/")
    ) {
      const accessToken = await requestAdminPanelAccess(
        headers,
        init.credentials ?? "include",
      );
      if (!accessToken) {
        const cancelled = new Error("Accès administrateur annulé.");
        cancelled.name = "AbortError";
        throw cancelled;
      }

      headers.set(ADMIN_PANEL_ACCESS_TOKEN_HEADER, accessToken);
      response = await fetch(retryInput, {
        ...init,
        method,
        headers,
        credentials: init.credentials ?? "include",
      });
    }
  }

  if (
    !response.ok &&
    response.status === 428 &&
    ADMIN_MUTATING_METHODS.has(method) &&
    _adminActionPinPromptHandler
  ) {
    const challenge = await parseErrorBody(response.clone(), method);
    const actionPath = getAdminActionPath(requestInfo.url);
    if (
      getStringField(challenge, "code") === "ADMIN_ACTION_PIN_REQUIRED" &&
      actionPath.startsWith("/api/admin/")
    ) {
      const actionToken = await _adminActionPinPromptHandler((pin) =>
        verifyAdminActionPin(
          pin,
          { method, path: actionPath },
          headers,
          init.credentials ?? "include",
        ),
      );
      if (!actionToken) {
        const cancelled = new Error("Action annulée.");
        cancelled.name = "AbortError";
        throw cancelled;
      }

      const retryHeaders = new Headers(headers);
      retryHeaders.set(ADMIN_ACTION_PIN_TOKEN_HEADER, actionToken);
      response = await fetch(retryInput, {
        ...init,
        method,
        headers: retryHeaders,
        credentials: init.credentials ?? "include",
      });
    }
  }

  if (!response.ok) {
    const errorData = await parseErrorBody(response, method);
    const errorCode =
      errorData && typeof errorData === "object"
        ? (errorData as Record<string, unknown>).error
        : undefined;
    if (
      response.status === 503 &&
      errorCode === "MaintenanceMode" &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(
        new CustomEvent("yookpay:maintenance", { detail: requestInfo }),
      );
    }
    throw new ApiError(response, errorData, requestInfo);
  }

  const result = (await parseSuccessBody(response, responseType, requestInfo)) as T;
  if (/\/auth\/(logout|password|bootstrap-admin)$/.test(requestInfo.url)) {
    resetCsrfToken();
  }
  return result;
}
