import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import {
  buildMeSombAuthorization,
  getMeSombService,
  isMeSombDefinitiveFailure,
  MeSombApiError,
  meSombFinalStatus,
  normalizeMeSombPhone,
  verifyMeSombWebhookSignature,
} from "./mesomb";

test("MeSomb maps only documented country and operator values", () => {
  assert.equal(getMeSombService("CM", "MTN"), "MTN");
  assert.equal(getMeSombService("CI", "WAVE"), "WAVE");
  assert.equal(getMeSombService("TZ", "HALO_PESA"), "HALOTEL");
  assert.equal(getMeSombService("TZ", "TIGO_PESA"), "YAS");
  assert.equal(getMeSombService("TZ", "VOD"), "VODACOM");
  assert.equal(getMeSombService("ZM", "ZAMTEL"), "ZAMTEL");
  assert.equal(getMeSombService("GH", "MTN"), null);
  assert.equal(getMeSombService("CM", "SWYCHPE"), null);
  assert.equal(getMeSombService("US", "MTN"), null);
});

test("MeSomb signs POST bodies with SHA-256 and includes required headers", () => {
  const signed = buildMeSombAuthorization({
    method: "POST",
    url: new URL("https://api.mesomb.com/v1.1/payment/collect/"),
    date: "1760000000000",
    nonce: "unique-request-nonce",
    applicationKey: "application",
    accessKey: "access",
    secretKey: "secret",
    body: { amount: 100, payer: "670000000" },
    transactionId: "YP123",
  });

  assert.match(signed.authorization, /^HMAC-SHA256 Credential=access\/\d{8}\/payment\/mesomb_request,/);
  assert.match(signed.authorization, /Signature=[0-9a-f]{64}$/);
  assert.equal(
    signed.signedHeaders,
    "content-type;host;x-mesomb-application;x-mesomb-date;x-mesomb-nonce;x-mesomb-operationmode;x-mesomb-trxid",
  );
  assert.match(signed.canonicalRequest, /^POST\n\/v1\.1\/payment\/collect\/\n\n/);
});

test("MeSomb check requests support a signed GET without a nonce", () => {
  const signed = buildMeSombAuthorization({
    method: "GET",
    url: new URL("https://api.mesomb.com/v1.1/payment/transactions/check/?ids=YP123&source=EXTERNAL"),
    date: "1760000000",
    nonce: "",
    applicationKey: "application",
    accessKey: "access",
    secretKey: "secret",
  });

  assert.equal(signed.signedHeaders, "host;x-mesomb-application;x-mesomb-date");
  assert.match(signed.canonicalRequest, /\nids=YP123&source=EXTERNAL\n/);
});

test("MeSomb normalizes international phone numbers to local digits", () => {
  assert.equal(normalizeMeSombPhone("+237 687 19 48 30", "CM"), "687194830");
  assert.equal(normalizeMeSombPhone("00237 687 19 48 30", "CM"), "687194830");
  assert.equal(normalizeMeSombPhone("670000000", "CM"), "670000000");
  assert.throws(() => normalizeMeSombPhone("123", "CM"), /numéro local valide/);
});

test("MeSomb final states settle only after explicit success or failure", () => {
  assert.equal(meSombFinalStatus("SUCCESS"), "SUCCESS");
  assert.equal(meSombFinalStatus("succeeded"), "SUCCESS");
  assert.equal(meSombFinalStatus("REFUNDED"), "FAILED");
  assert.equal(meSombFinalStatus("WAITING_VALIDATION"), null);
  assert.equal(meSombFinalStatus("COLLECTED"), null);
});

test("MeSomb webhook verification checks the timestamp and raw-body signature", () => {
  const secret = "whsec_test";
  const timestamp = "1760000000";
  const rawBody = Buffer.from('{"event_type":"payment.transaction.success"}');
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody.toString("utf8")}`)
    .digest("hex");
  const input = {
    rawBody,
    signatureHeader: `t=${timestamp},v1=${signature}`,
    timestampHeader: timestamp,
    secret,
    nowSeconds: Number(timestamp),
  };

  assert.equal(verifyMeSombWebhookSignature(input), true);
  assert.equal(verifyMeSombWebhookSignature({ ...input, rawBody: Buffer.from("{}") }), false);
  assert.equal(verifyMeSombWebhookSignature({ ...input, timestampHeader: "1760000001" }), false);
  assert.equal(
    verifyMeSombWebhookSignature({ ...input, nowSeconds: Number(timestamp) + 301 }),
    false,
  );
});

test("MeSomb distinguishes explicit client rejection from uncertain failures", () => {
  assert.equal(isMeSombDefinitiveFailure(new MeSombApiError("bad request", 400)), true);
  assert.equal(isMeSombDefinitiveFailure(new MeSombApiError("timeout", 408)), false);
  assert.equal(isMeSombDefinitiveFailure(new MeSombApiError("conflict", 409)), false);
  assert.equal(isMeSombDefinitiveFailure(new MeSombApiError("gateway", 502)), false);
  assert.equal(isMeSombDefinitiveFailure(new Error("network failure")), false);
});
