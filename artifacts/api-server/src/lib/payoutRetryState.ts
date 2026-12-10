export type ProviderRetryStatus =
  | "SUBMITTING"
  | "PENDING"
  | "INSUFFICIENT_BALANCE"
  | "SUCCESS"
  | "FAILED";

export interface ProviderRetryAttempt {
  reference: string;
  provider: string;
  status: ProviderRetryStatus;
  submittedAt: string;
  completedAt: string | null;
  providerReference: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export interface ProviderErrorEvidence {
  isInsufficientBalance: boolean;
  code: string | null;
  message: string | null;
}

const BALANCE_ERROR_PATTERN =
  /\b(insufficient|not enough|low|too low)\b.{0,45}\b(balance|funds|wallet)\b|\b(balance|funds|wallet)\b.{0,45}\b(insufficient|not enough|low|too low)\b|\bsolde\b.{0,45}\binsuffisant(?:e|s|es)?\b|\bfonds?\b.{0,45}\binsuffisant(?:e|s|es)?\b/i;
const BALANCE_ERROR_CODE_PATTERN =
  /\b(?:INSUFFICIENT_(?:BALANCE|FUNDS)|(?:BALANCE|FUNDS)_INSUFFICIENT|LOW_BALANCE|BALANCE_TOO_LOW|NOT_ENOUGH_(?:BALANCE|FUNDS))\b/i;
const SAFE_PROVIDER_MESSAGE_LENGTH = 300;

function cleanMessage(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()
    .slice(0, SAFE_PROVIDER_MESSAGE_LENGTH);
}

function collectProviderStrings(value: unknown, depth = 0): Array<{ key: string; value: string }> {
  if (depth > 5 || value == null) return [];
  if (typeof value === "string") return [{ key: "", value }];
  if (typeof value !== "object") return [];

  const entries = value instanceof Error
    ? [["message", value.message], ...Object.entries(value)]
    : Object.entries(value as Record<string, unknown>);
  return entries.flatMap(([key, nested]) => {
    if (/authorization|token|api.?key|secret|password|cookie/i.test(key)) return [];
    if (typeof nested === "string" || typeof nested === "number") {
      return [{ key, value: String(nested) }];
    }
    return collectProviderStrings(nested, depth + 1);
  });
}

/**
 * Only recognize an explicit provider balance/funds rejection. HTTP status
 * codes such as 403, 409, or 500 are not balance evidence on their own.
 */
export function getProviderInsufficientBalanceEvidence(value: unknown): ProviderErrorEvidence {
  const strings = collectProviderStrings(value);
  const codeEntry = strings.find(({ key, value: text }) =>
    /^(code|error.?code|failure.?code|response.?code|diagnostic.?code)$/i.test(key) &&
    BALANCE_ERROR_CODE_PATTERN.test(text),
  );
  const matchingEntry = strings.find(({ value: text }) =>
    BALANCE_ERROR_PATTERN.test(text) || BALANCE_ERROR_CODE_PATTERN.test(text),
  );
  const messageEntry = strings.find(({ key, value: text }) =>
    /^(message|error|description|failure.?message|detail)$/i.test(key) &&
    (BALANCE_ERROR_PATTERN.test(text) || BALANCE_ERROR_CODE_PATTERN.test(text)),
  );
  const matched = messageEntry ?? codeEntry ?? matchingEntry;
  return {
    isInsufficientBalance: Boolean(matched),
    code: codeEntry ? cleanMessage(codeEntry.value) : null,
    message: matched ? cleanMessage(matched.value) : null,
  };
}

function parseAttempts(metadata: Record<string, unknown>): ProviderRetryAttempt[] {
  const value = metadata.providerRetryAttempts;
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const attempt = entry as Record<string, unknown>;
    if (typeof attempt.reference !== "string" || typeof attempt.provider !== "string") return [];
    const status = String(attempt.status ?? "PENDING").toUpperCase() as ProviderRetryStatus;
    return [{
      reference: attempt.reference,
      provider: attempt.provider,
      status: ["SUBMITTING", "PENDING", "INSUFFICIENT_BALANCE", "SUCCESS", "FAILED"].includes(status)
        ? status
        : "PENDING",
      submittedAt: typeof attempt.submittedAt === "string" ? attempt.submittedAt : "",
      completedAt: typeof attempt.completedAt === "string" ? attempt.completedAt : null,
      providerReference: typeof attempt.providerReference === "string" ? attempt.providerReference : null,
      errorCode: typeof attempt.errorCode === "string" ? attempt.errorCode : null,
      errorMessage: typeof attempt.errorMessage === "string" ? attempt.errorMessage : null,
    }];
  });
}

function upsertAttempt(
  attempts: ProviderRetryAttempt[],
  attempt: ProviderRetryAttempt,
): ProviderRetryAttempt[] {
  const index = attempts.findIndex((existing) => existing.reference === attempt.reference);
  if (index < 0) return [...attempts, attempt];
  const next = [...attempts];
  const existing = next[index];
  next[index] = {
    ...existing,
    ...attempt,
    submittedAt: attempt.submittedAt || existing.submittedAt,
    providerReference: attempt.providerReference ?? existing.providerReference,
  };
  return next;
}

export function markProviderPayoutManualPending(
  metadata: Record<string, unknown>,
  input: {
    provider: string;
    reference: string;
    evidence: ProviderErrorEvidence;
    providerReference?: string | null;
    now?: Date;
  },
): Record<string, unknown> {
  const now = input.now ?? new Date();
  const existingAttempts = parseAttempts(metadata);
  const existingAttempt = existingAttempts.find((attempt) => attempt.reference === input.reference);
  const attempts = upsertAttempt(existingAttempts, {
    reference: input.reference,
    provider: input.provider,
    status: "INSUFFICIENT_BALANCE",
    submittedAt: existingAttempt?.submittedAt || now.toISOString(),
    completedAt: now.toISOString(),
    providerReference: input.providerReference ?? null,
    errorCode: input.evidence.code,
    errorMessage: input.evidence.message,
  });
  return {
    ...metadata,
    provider: input.provider,
    ...(input.providerReference ? { providerRetryProviderReference: input.providerReference } : {}),
    providerManualPending: true,
    providerManualReason: "INSUFFICIENT_PROVIDER_BALANCE",
    providerManualMessage: input.evidence.message,
    providerManualErrorCode: input.evidence.code,
    providerActiveRetryReference: null,
    providerRetryState: "MANUAL",
    providerRetryAttempts: attempts,
  };
}

export function beginProviderPayoutRetry(
  metadata: Record<string, unknown>,
  input: { provider: string; reference: string; now?: Date },
): Record<string, unknown> {
  const now = input.now ?? new Date();
  const attempts = upsertAttempt(parseAttempts(metadata), {
    reference: input.reference,
    provider: input.provider,
    status: "SUBMITTING",
    submittedAt: now.toISOString(),
    completedAt: null,
    providerReference: null,
    errorCode: null,
    errorMessage: null,
  });
  return {
    ...metadata,
    provider: input.provider,
    providerManualPending: false,
    providerManualReason: null,
    providerManualMessage: null,
    providerManualErrorCode: null,
    providerRetryProviderReference: null,
    providerActiveRetryReference: input.reference,
    providerRetryState: "SUBMITTING",
    providerRetryAttempts: attempts,
  };
}

export function updateProviderPayoutRetry(
  metadata: Record<string, unknown>,
  input: {
    reference: string;
    provider: string;
    status: ProviderRetryStatus;
    providerReference?: string | null;
    evidence?: ProviderErrorEvidence;
    now?: Date;
  },
): Record<string, unknown> {
  const now = input.now ?? new Date();
  const attempts = upsertAttempt(parseAttempts(metadata), {
    reference: input.reference,
    provider: input.provider,
    status: input.status,
    submittedAt: "",
    completedAt: ["SUCCESS", "FAILED", "INSUFFICIENT_BALANCE"].includes(input.status)
      ? now.toISOString()
      : null,
    providerReference: input.providerReference ?? null,
    errorCode: input.evidence?.code ?? null,
    errorMessage: input.evidence?.message ?? null,
  });
  const manualPending = input.status === "INSUFFICIENT_BALANCE";
  const completed = input.status === "SUCCESS" || input.status === "FAILED";
  return {
    ...metadata,
    provider: input.provider,
    ...(input.providerReference ? { providerRetryProviderReference: input.providerReference } : {}),
    providerManualPending: manualPending,
    providerManualReason: manualPending ? "INSUFFICIENT_PROVIDER_BALANCE" : null,
    providerManualMessage: manualPending ? input.evidence?.message ?? null : null,
    providerManualErrorCode: manualPending ? input.evidence?.code ?? null : null,
    providerActiveRetryReference: completed || manualPending ? null : input.reference,
    providerRetryState: manualPending ? "MANUAL" : input.status,
    providerRetryAttempts: attempts,
  };
}

export function mergeProviderPayoutSettlementMetadata(
  currentValue: unknown,
  status: "SUCCESS" | "FAILED",
  patch?: Record<string, unknown>,
  now = new Date(),
): Record<string, unknown> | null {
  const parsedCurrent = typeof currentValue === "string"
    ? (() => {
        try {
          return JSON.parse(currentValue) as unknown;
        } catch {
          return null;
        }
      })()
    : currentValue;
  const current = parsedCurrent && typeof parsedCurrent === "object" && !Array.isArray(parsedCurrent)
    ? parsedCurrent as Record<string, unknown>
    : null;
  if (!current && !patch) return null;
  const merged = { ...(current ?? {}), ...(patch ?? {}) };
  const reference = typeof merged.providerActiveRetryReference === "string"
    ? merged.providerActiveRetryReference
    : "";
  if (!reference) return merged;

  const attempts = upsertAttempt(parseAttempts(merged), {
    reference,
    provider: String(merged.provider ?? ""),
    status,
    submittedAt: "",
    completedAt: now.toISOString(),
    providerReference: typeof merged.providerRetryProviderReference === "string"
      ? merged.providerRetryProviderReference
      : null,
    errorCode: null,
    errorMessage: null,
  });
  return {
    ...merged,
    providerManualPending: false,
    providerActiveRetryReference: null,
    providerRetryState: status,
    providerRetryAttempts: attempts,
  };
}

export function getProviderPayoutRequestReference(
  metadata: Record<string, unknown> | null | undefined,
  originalReference: string,
): string {
  const activeReference = metadata?.providerActiveRetryReference;
  return typeof activeReference === "string" && activeReference.trim()
    ? activeReference
    : originalReference;
}
