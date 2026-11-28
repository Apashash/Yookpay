import { randomInt } from "node:crypto";

export const ACCOUNT_NUMBER_PATTERN = /^[0-9]{9}$/;

export function generateAccountNumber(): string {
  return String(randomInt(100_000_000, 1_000_000_000));
}

export function isAccountNumberDuplicateError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;

  const record = error as {
    code?: unknown;
    message?: unknown;
    cause?: unknown;
  };
  const cause = record.cause && typeof record.cause === "object"
    ? record.cause as { code?: unknown; message?: unknown }
    : null;

  return [record, cause].some((candidate) =>
    candidate?.code === "ER_DUP_ENTRY" &&
    typeof candidate.message === "string" &&
    candidate.message.includes("users_account_number_uq")
  );
}
