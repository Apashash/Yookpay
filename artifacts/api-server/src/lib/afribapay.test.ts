import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  getAfribapayRoute,
  parseAfribapayTransaction,
  verifyAfribapayWebhookSignature,
} from "./afribapay";

test("Afribapay webhook signature verifies the exact raw JSON body", () => {
  const rawBody = Buffer.from('{"status":"SUCCESS","order_id":"order-1"}');
  const key = "unit-test-key";
  const signature = createHmac("sha256", key).update(rawBody).digest("hex");

  assert.equal(verifyAfribapayWebhookSignature(rawBody, signature, key), true);
  assert.equal(verifyAfribapayWebhookSignature(Buffer.from(`${rawBody.toString()} `), signature, key), false);
  assert.equal(verifyAfribapayWebhookSignature(rawBody, "not-a-signature", key), false);
  assert.equal(verifyAfribapayWebhookSignature(rawBody, signature), false);
});

test("Afribapay transaction parser accepts only documented states", () => {
  assert.equal(parseAfribapayTransaction({ status: "PENDING", order_id: "order-1" }).status, "PENDING");
  assert.equal(parseAfribapayTransaction({ status: "success" }).status, "SUCCESS");
  assert.throws(() => parseAfribapayTransaction({ status: "PROCESSING" }), /unknown transaction status/i);
});

test("Afribapay special pay-in routes do not imply payout support", async () => {
  const walletRoute = await getAfribapayRoute("BF", "WLIGDICASH", "XOF", "DEPOSIT");
  assert.equal(walletRoute?.supportsPayin, true);
  assert.equal(walletRoute?.otpMode, "API");
  assert.equal(await getAfribapayRoute("BF", "WLIGDICASH", "XOF", "WITHDRAWAL"), null);

  const djamoRoute = await getAfribapayRoute("CI", "DJAMO", "XOF", "DEPOSIT");
  assert.equal(djamoRoute?.providerCode, "djamo");
  assert.equal(djamoRoute?.supportsPayout, false);
});
