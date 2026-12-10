import assert from "node:assert/strict";
import test from "node:test";
import {
  beginProviderPayoutRetry,
  getProviderInsufficientBalanceEvidence,
  getProviderPayoutRequestReference,
  markProviderPayoutManualPending,
  mergeProviderPayoutSettlementMetadata,
  updateProviderPayoutRetry,
} from "./payoutRetryState";

test("recognizes only explicit insufficient-balance responses", () => {
  assert.equal(
    getProviderInsufficientBalanceEvidence({ message: "Insufficient provider balance" }).isInsufficientBalance,
    true,
  );
  assert.equal(
    getProviderInsufficientBalanceEvidence({ failureCode: "INSUFFICIENT_FUNDS" }).isInsufficientBalance,
    true,
  );
  assert.equal(
    getProviderInsufficientBalanceEvidence({ status: 403, message: "Access denied" }).isInsufficientBalance,
    false,
  );
  assert.equal(
    getProviderInsufficientBalanceEvidence(new Error("Request timed out")).isInsufficientBalance,
    false,
  );
  assert.deepEqual(
    getProviderInsufficientBalanceEvidence({
      code: "INSUFFICIENT_BALANCE",
      message: "Solde du compte fournisseur insuffisant",
    }),
    {
      isInsufficientBalance: true,
      code: "INSUFFICIENT_BALANCE",
      message: "Solde du compte fournisseur insuffisant",
    },
  );
});

test("manual pending metadata retains the original reference and appends a retry", () => {
  const initial = markProviderPayoutManualPending(
    { provider: "AFRIBAPAY", providerAmount: 500 },
    {
      provider: "AFRIBAPAY",
      reference: "YPY-ORIGINAL",
      evidence: {
        isInsufficientBalance: true,
        code: "INSUFFICIENT_BALANCE",
        message: "Solde insuffisant",
      },
      now: new Date("2026-12-10T10:00:00.000Z"),
    },
  );
  const submitting = beginProviderPayoutRetry(initial, {
    provider: "MESOMB",
    reference: "YPY-RETRY",
    now: new Date("2026-12-10T10:05:00.000Z"),
  });
  const settled = mergeProviderPayoutSettlementMetadata(
    submitting,
    "SUCCESS",
    { providerReference: "provider-transaction-2" },
    new Date("2026-12-10T10:06:00.000Z"),
  );

  assert.equal(getProviderPayoutRequestReference(submitting, "YPY-ORIGINAL"), "YPY-RETRY");
  assert.equal(settled?.providerManualPending, false);
  assert.equal(settled?.providerActiveRetryReference, null);
  assert.deepEqual(
    (settled?.providerRetryAttempts as Array<{ reference: string; status: string }>).map(({ reference, status }) => ({
      reference,
      status,
    })),
    [
      { reference: "YPY-ORIGINAL", status: "INSUFFICIENT_BALANCE" },
      { reference: "YPY-RETRY", status: "SUCCESS" },
    ],
  );
});

test("a second explicit balance rejection returns the transaction to the manual queue", () => {
  const starting = beginProviderPayoutRetry(
    markProviderPayoutManualPending({}, {
      provider: "PIXPAY",
      reference: "YPY-ORIGINAL",
      evidence: { isInsufficientBalance: true, code: null, message: "Insufficient funds" },
      now: new Date("2026-12-10T10:00:00.000Z"),
    }),
    {
      provider: "PAWAPAY",
      reference: "YPY-RETRY",
      now: new Date("2026-12-10T10:05:00.000Z"),
    },
  );
  const manual = updateProviderPayoutRetry(starting, {
    reference: "YPY-RETRY",
    provider: "PAWAPAY",
    status: "INSUFFICIENT_BALANCE",
    evidence: { isInsufficientBalance: true, code: "LOW_BALANCE", message: "Wallet balance too low" },
    now: new Date("2026-12-10T10:06:00.000Z"),
  });

  assert.equal(manual.providerManualPending, true);
  assert.equal(manual.providerActiveRetryReference, null);
  assert.equal(manual.providerRetryState, "MANUAL");
});
