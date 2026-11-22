import type { Transaction } from "@workspace/db/schema";
import { getIziPaymentIntent, getIziPayout, type IziPaymentIntent } from "./izichangepay";
import type { IziPayDepositAmounts } from "./izipaySettlement";

type FinalStatus = "SUCCESS" | "FAILED";

export type IziPayReconciliation = {
  finalStatus: FinalStatus | null;
  metadataPatch: Record<string, unknown>;
  depositAmounts?: IziPayDepositAmounts;
};

function metadataRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function amount(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function money(value: number): string {
  return (Math.round((value + Number.EPSILON) * 100) / 100).toFixed(2);
}

function depositAmountsFor(intent: IziPaymentIntent, tx: Transaction): IziPayDepositAmounts | undefined {
  const received = amount(intent.totalAmountReceived) ?? amount(tx.amount);
  if (received === null || received <= 0) return undefined;
  const providerNet = amount(intent.amountNetMerchant);
  if (providerNet === null) return undefined;
  const rate = amount(tx.feeRate) ?? 0.02;
  const yookPayFee = received * Math.min(Math.max(rate, 0), 1);
  const appNet = Math.max(received - yookPayFee, 0);
  const credited = Math.min(providerNet, appNet);
  return {
    amount: money(received),
    fee: money(received - credited),
    netAmount: money(credited),
  };
}

function encashedAmountsFor(intent: IziPaymentIntent, tx: Transaction): IziPayDepositAmounts | undefined {
  // amountEncashed is already net of IziChange's provider fees; it is the
  // actual amount received by the merchant, not the rejected gross amount.
  const encashedNet = amount(intent.amountEncashed);
  if (encashedNet === null || encashedNet <= 0) return undefined;
  const rate = amount(tx.feeRate) ?? 0.02;
  const yookPayFee = encashedNet * Math.min(Math.max(rate, 0), 1);
  const credited = Math.max(encashedNet - yookPayFee, 0);
  return {
    amount: money(encashedNet),
    fee: money(encashedNet - credited),
    netAmount: money(credited),
  };
}

export async function reconcileIziPayTransaction(tx: Transaction): Promise<IziPayReconciliation> {
  const metadata = metadataRecord(tx.metadata);
  const now = new Date().toISOString();
  if (!tx.providerReference) {
    return {
      finalStatus: null,
      metadataPatch: { reconciliationRequired: true, reconciliationReason: "missing_provider_reference", lastIziPayCheckAt: now },
    };
  }

  if (tx.type === "WITHDRAWAL") {
    const payout = await getIziPayout(tx.providerReference);
    const providerStatus = payout.status.toLowerCase();
    const finalStatus = providerStatus === "confirmed"
      ? "SUCCESS"
      : providerStatus === "failed"
      ? "FAILED"
      : null;
    return {
      finalStatus,
      metadataPatch: {
        izipayStatus: payout.status,
        izipayTxHash: payout.txHash ?? null,
        izipayFailureReason: payout.failureReason ?? null,
        lastIziPayCheckAt: now,
      },
    };
  }

  const intent = await getIziPaymentIntent(tx.providerReference);
  const providerStatus = intent.status.toLowerCase();
  const irregularStatus = String(intent.irregularStatus ?? "none").toLowerCase();
  const totalReceived = amount(intent.totalAmountReceived) ?? 0;
  const baseMetadata = {
    izipayStatus: intent.status,
    izipayIrregularStatus: irregularStatus,
    izipayPaymentResult: intent.paymentResult ?? null,
    izipayTotalAmountReceived: intent.totalAmountReceived ?? null,
    izipayAmountNetMerchant: intent.amountNetMerchant ?? null,
    lastIziPayCheckAt: now,
  };

  if (irregularStatus === "pending_decision") {
    return {
      finalStatus: null,
      metadataPatch: { ...baseMetadata, reconciliationRequired: true, reconciliationReason: "provider_dispute_pending" },
    };
  }

  if (irregularStatus === "refunded") {
    const refundPayoutId = typeof intent.irregularRefundPayoutId === "string"
      ? intent.irregularRefundPayoutId
      : null;
    if (refundPayoutId) {
      const refund = await getIziPayout(refundPayoutId);
      if (refund.status.toLowerCase() === "confirmed") {
        return { finalStatus: "FAILED", metadataPatch: { ...baseMetadata, izipayRefundPayoutId: refundPayoutId } };
      }
      return {
        finalStatus: null,
        metadataPatch: {
          ...baseMetadata,
          izipayRefundPayoutId: refundPayoutId,
          izipayRefundStatus: refund.status,
          reconciliationRequired: true,
          reconciliationReason: "provider_refund_not_confirmed",
        },
      };
    }
    return {
      finalStatus: null,
      metadataPatch: { ...baseMetadata, reconciliationRequired: true, reconciliationReason: "provider_refund_reference_missing" },
    };
  }

  if (irregularStatus === "encashed") {
    const amounts = encashedAmountsFor(intent, tx);
    if (!amounts) {
      return {
        finalStatus: null,
        metadataPatch: { ...baseMetadata, reconciliationRequired: true, reconciliationReason: "encashed_amount_missing" },
      };
    }
    return {
      finalStatus: "SUCCESS",
      metadataPatch: { ...baseMetadata, izipayAmountEncashed: intent.amountEncashed },
      depositAmounts: amounts,
    };
  }

  if (providerStatus === "completed") {
    const amounts = depositAmountsFor(intent, tx);
    if (!amounts) {
      return {
        finalStatus: null,
        metadataPatch: { ...baseMetadata, reconciliationRequired: true, reconciliationReason: "provider_amount_missing" },
      };
    }
    return { finalStatus: "SUCCESS", metadataPatch: baseMetadata, depositAmounts: amounts };
  }

  if (providerStatus === "expired" && totalReceived > 0) {
    return {
      finalStatus: null,
      metadataPatch: {
        ...baseMetadata,
        reconciliationRequired: true,
        reconciliationReason: "expired_with_funds",
      },
    };
  }

  if (providerStatus === "expired" || providerStatus === "cancelled") {
    return { finalStatus: "FAILED", metadataPatch: baseMetadata };
  }

  return { finalStatus: null, metadataPatch: baseMetadata };
}
