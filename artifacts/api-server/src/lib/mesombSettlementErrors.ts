export type MeSombSettlementFailureCode =
  | "not_mesomb_transaction"
  | "reference_mismatch"
  | "amount_mismatch"
  | "currency_mismatch"
  | "country_mismatch"
  | "service_mismatch"
  | "transaction_type_mismatch"
  | "provider_reference_mismatch"
  | "missing_country"
  | "wallet_missing";

export type MeSombAmountDiagnostics = {
  expectedAmount: number;
  comparedAmount: number;
  comparisonField: "amount" | "trxamount";
  amount: number;
  fees: number | null;
  trxamount: number | null;
};

export class MeSombSettlementError extends Error {
  constructor(
    readonly failureCode: MeSombSettlementFailureCode,
    readonly amountDiagnostics?: MeSombAmountDiagnostics,
  ) {
    super(failureCode);
    this.name = "MeSombSettlementError";
  }
}

export function getSafeMeSombLogReference(reference: string): string {
  return /^[A-Za-z0-9_-]{1,80}$/.test(reference) ? reference : "invalid";
}

export function getMeSombSettlementFailureCode(error: unknown): string {
  if (error instanceof MeSombSettlementError) return error.failureCode;

  if (error instanceof Error) {
    if (error.message === "Cannot settle fiat transaction without a country") {
      return "missing_country";
    }
    if (error.message === "Country wallet missing during settlement") {
      return "wallet_missing";
    }
  }

  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Za-z0-9_-]{1,32}$/.test(code)) {
      return `runtime_code_${code.toUpperCase()}`;
    }
  }

  return "unexpected_processing_error";
}

function formatDiagnosticAmount(value: number | null): string {
  if (value === null) return "unavailable";
  if (!Number.isFinite(value) || Math.abs(value) > 1_000_000_000_000) return "invalid";
  return value.toFixed(2);
}

export function getMeSombSettlementAmountDiagnostic(error: unknown): string | null {
  if (!(error instanceof MeSombSettlementError) || error.failureCode !== "amount_mismatch") {
    return null;
  }
  const details = error.amountDiagnostics;
  if (!details) return null;
  return [
    `expected=${formatDiagnosticAmount(details.expectedAmount)}`,
    `compare=${formatDiagnosticAmount(details.comparedAmount)}`,
    `field=${details.comparisonField}`,
    `amount=${formatDiagnosticAmount(details.amount)}`,
    `fees=${formatDiagnosticAmount(details.fees)}`,
    `trxamount=${formatDiagnosticAmount(details.trxamount)}`,
  ].join(" ");
}
