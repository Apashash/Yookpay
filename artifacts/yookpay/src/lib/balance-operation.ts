export type BalanceOperation = "SET" | "ADD" | "SUBTRACT";

export function amountToCents(value: string): bigint | null {
  const normalized = value.trim();
  const match = /^(\d{1,16})(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) return null;
  const cents = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  return cents <= 999_999_999_999_999_999n ? cents : null;
}

export function centsToAmount(cents: bigint): string {
  const whole = cents / 100n;
  const fraction = (cents % 100n).toString().padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function applyBalanceOperation(
  current: string,
  input: string,
  operation: BalanceOperation,
): string | null {
  const currentCents = amountToCents(current);
  const inputCents = amountToCents(input);
  if (currentCents === null || inputCents === null) return null;
  const result = operation === "ADD"
    ? currentCents + inputCents
    : operation === "SUBTRACT"
      ? currentCents - inputCents
      : inputCents;
  if (result < 0n || result > 999_999_999_999_999_999n) return null;
  return centsToAmount(result);
}
