import test from "node:test";
import assert from "node:assert/strict";
import {
  extractMerchantSiteReference,
  isApiPaymentMetadata,
  serializePublicTransactionMetadata,
} from "./publicTransactionMetadata";

test("public transaction metadata omits provider fields but preserves merchant metadata", () => {
  assert.deepEqual(
    serializePublicTransactionMetadata({
      orderId: "ORDER-1",
      customerNote: "Invoice 12",
      notificationUrl: "https://merchant.example/private-webhook",
      webhook_url: "https://merchant.example/legacy-webhook",
      callbackUrl: "https://merchant.example/callback",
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

test("isApiPaymentMetadata detects API payments and excludes regular portal transactions", () => {
  assert.equal(isApiPaymentMetadata({ source: "API", apiKeyId: 12 }), true);
  assert.equal(isApiPaymentMetadata({ apiPayment: true }), true);
  assert.equal(isApiPaymentMetadata({ notificationUrl: "https://merchant.example/webhook" }), true);
  assert.equal(isApiPaymentMetadata({ flow: "direct", provider: "MESOMB" }), true);
  assert.equal(isApiPaymentMetadata({ flow: "redirect", provider: "ACCOUNTPE" }), true);

  assert.equal(isApiPaymentMetadata({ flow: "STANDARD", feeBearer: "SENDER", provider: "MESOMB" }), false);
  assert.equal(isApiPaymentMetadata({ paymentLinkId: 42, paymentLinkToken: "tok" }), false);
  assert.equal(isApiPaymentMetadata({ source: "yookpay_wallet_deposit" }), false);
  assert.equal(isApiPaymentMetadata(null), false);
  assert.equal(isApiPaymentMetadata(undefined), false);
});

test("extractMerchantSiteReference reads common merchant reference keys cleanly", () => {
  assert.equal(extractMerchantSiteReference({ orderId: "CMD-42" }), "CMD-42");
  assert.equal(extractMerchantSiteReference({ external_reference: "SITE-991" }), "SITE-991");
  assert.equal(extractMerchantSiteReference({ merchantReference: "MR-100", orderId: "CMD-42" }), "MR-100");
  assert.equal(extractMerchantSiteReference({ order_id: 12345 }), "12345");
  assert.equal(extractMerchantSiteReference({ paymentLinkId: 42, transactionId: 9 }), null);
  assert.equal(extractMerchantSiteReference({ orderId: "   " }), null);
  assert.equal(extractMerchantSiteReference(null), null);
});
