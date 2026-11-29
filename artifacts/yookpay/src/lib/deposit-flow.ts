export type DepositContinuationInput = {
  transaction: { status: string };
  pending?: boolean;
  flow?: string;
  paymentLink?: string | null;
  smsLink?: string | null;
  actionLinks?: Array<{ url: string }>;
  qrCodeDataUrl?: string | null;
};

export type DepositContinuation =
  | { kind: "external"; url: string }
  | { kind: "confirmation" }
  | { kind: "history" };

export function getDepositContinuation(
  result: DepositContinuationInput,
): DepositContinuation {
  if (result.transaction.status === "SUCCESS" || result.transaction.status === "FAILED") {
    return { kind: "history" };
  }

  if (result.paymentLink) {
    return { kind: "external", url: result.paymentLink };
  }

  if (!result.pending && result.transaction.status !== "PENDING") {
    return { kind: "history" };
  }

  // QMoney requires an OTP entered in YookPay, even if the provider also
  // returns a link. Keep that confirmation screen available.
  if (result.flow === "QMONEY") {
    return { kind: "confirmation" };
  }

  if (result.smsLink) {
    return { kind: "external", url: result.smsLink };
  }

  if (result.qrCodeDataUrl) {
    return { kind: "confirmation" };
  }

  if (result.actionLinks?.length === 1) {
    return { kind: "external", url: result.actionLinks[0].url };
  }

  if (result.pending || result.transaction.status === "PENDING") {
    return { kind: "confirmation" };
  }

  return { kind: "history" };
}
