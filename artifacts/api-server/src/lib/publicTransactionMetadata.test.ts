import test from "node:test";
import assert from "node:assert/strict";
import { serializePublicTransactionMetadata } from "./publicTransactionMetadata";

test("public transaction metadata omits provider fields but preserves merchant metadata", () => {
  assert.deepEqual(
    serializePublicTransactionMetadata({
      orderId: "ORDER-1",
      customerNote: "Invoice 12",
      provider: "AFRIBAPAY",
      afribapaySubmissionError: { code: "FORBIDDEN", message: "Payout is not enabled" },
      afribapayOperatorCode: "orange",
      accountPePayoutStatus: "PENDING",
      providerReference: "provider-tx-1",
    }),
    {
      orderId: "ORDER-1",
      customerNote: "Invoice 12",
    },
  );
});

test("public transaction metadata handles missing and non-object values", () => {
  assert.equal(serializePublicTransactionMetadata(null), null);
  assert.equal(serializePublicTransactionMetadata(undefined), null);
  assert.equal(serializePublicTransactionMetadata("merchant-value"), "merchant-value");
});
