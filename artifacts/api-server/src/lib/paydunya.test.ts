import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  buildPaydunyaSoftPayRequest,
  getPaydunyaChannel,
  normalizePaydunyaPhone,
  parsePaydunyaCallback,
  paydunyaFinalStatus,
  paydunyaSoftPayRequiresOtp,
  verifyPaydunyaHash,
} from "./paydunya";

test("PayDunya exposes documented deposit channels for YookPay operators", () => {
  assert.equal(getPaydunyaChannel("SN", "ORANGE", "DEPOSIT"), "orange-money-senegal");
  assert.equal(getPaydunyaChannel("CI", "WAVE", "DEPOSIT"), "wave-ci");
  assert.equal(getPaydunyaChannel("CM", "MTN", "DEPOSIT"), "mtn-cameroun");
  assert.equal(getPaydunyaChannel("TG", "TMONEY", "DEPOSIT"), "t-money-togo");
  assert.equal(getPaydunyaChannel("GH", "MTN", "DEPOSIT"), null);
});

test("PayDunya SoftPay maps all configured mobile deposit routes to documented endpoints", () => {
  const cases = [
    ["BJ", "MTN", "/v1/softpay/mtn-benin", "payment_token"],
    ["BJ", "MOOV", "/v1/softpay/moov-benin", "payment_token"],
    ["BF", "ORANGE", "/v1/softpay/orange-money-burkina", "payment_token"],
    ["BF", "MOOV", "/v1/softpay/moov-burkina", "moov_burkina_faso_payment_token"],
    ["CM", "MTN", "/v1/softpay/mtn-cameroun", "payment_token"],
    ["CI", "ORANGE", "/v1/softpay/orange-money-ci", "payment_token"],
    ["CI", "MTN", "/v1/softpay/mtn-ci", "payment_token"],
    ["CI", "MOOV", "/v1/softpay/moov-ci", "payment_token"],
    ["CI", "WAVE", "/v1/softpay/wave-ci", "wave_ci_payment_token"],
    ["ML", "ORANGE", "/v1/softpay/orange-money-mali", "payment_token"],
    ["ML", "MOOV", "/v1/softpay/moov-mali", "payment_token"],
    ["SN", "ORANGE", "/v1/softpay/new-orange-money-senegal", "invoice_token"],
    ["SN", "FREE", "/v1/softpay/free-money-senegal", "payment_token"],
    ["SN", "WAVE", "/v1/softpay/wave-senegal", "wave_senegal_payment_token"],
    ["TG", "TOGOCEL", "/v1/softpay/t-money-togo", "payment_token"],
    ["TG", "TMONEY", "/v1/softpay/t-money-togo", "payment_token"],
    ["TG", "MOOV", "/v1/softpay/moov-togo", "payment_token"],
  ] as const;
  for (const [country, operator, expectedPath, tokenKey] of cases) {
    const request = buildPaydunyaSoftPayRequest(country, operator, {
      token: "invoice-token",
      phone: "771234567",
      name: "Example Customer",
      email: "customer@example.test",
      otp: ["BF", "CI"].includes(country) && operator === "ORANGE" ? "1234" : undefined,
    });
    assert.equal(request.path, expectedPath);
    assert.equal(request.body[tokenKey], "invoice-token");
  }
});

test("PayDunya SoftPay asks for OTP only on documented Orange CI and BF routes", () => {
  assert.equal(paydunyaSoftPayRequiresOtp("CI", "ORANGE"), true);
  assert.equal(paydunyaSoftPayRequiresOtp("BF", "ORANGE"), true);
  assert.equal(paydunyaSoftPayRequiresOtp("SN", "ORANGE"), false);
  assert.equal(paydunyaSoftPayRequiresOtp("CI", "MTN"), false);
});

test("PayDunya withdrawal routes are limited to documented country/operator modes", () => {
  assert.equal(getPaydunyaChannel("BJ", "MOOV", "WITHDRAWAL"), "moov-benin");
  assert.equal(getPaydunyaChannel("TG", "TMONEY", "WITHDRAWAL"), "t-money-togo");
  assert.equal(getPaydunyaChannel("CM", "MTN", "WITHDRAWAL"), "mtn-cameroun");
  assert.equal(getPaydunyaChannel("CM", "ORANGE", "WITHDRAWAL"), null);
  assert.equal(getPaydunyaChannel("ML", "MOOV", "WITHDRAWAL"), null);
  assert.equal(getPaydunyaChannel("GH", "MTN", "WITHDRAWAL"), null);
});

test("PayDunya phone aliases omit country prefix and preserve the local number", () => {
  assert.equal(normalizePaydunyaPhone("+221 77 123 45 67", "SN"), "771234567");
  assert.equal(normalizePaydunyaPhone("077 123 45 67", "SN"), "771234567");
  assert.equal(normalizePaydunyaPhone("097 12 34 56", "BJ"), "097123456");
  assert.throws(() => normalizePaydunyaPhone("123", "SN"), /format attendu/);
});

test("PayDunya maps only documented final states to settlement", () => {
  assert.equal(paydunyaFinalStatus("completed"), "SUCCESS");
  assert.equal(paydunyaFinalStatus("success"), "SUCCESS");
  assert.equal(paydunyaFinalStatus("cancelled"), "FAILED");
  assert.equal(paydunyaFinalStatus("created"), null);
  assert.equal(paydunyaFinalStatus("pending"), null);
});

test("PayDunya verifies the documented SHA-512 master-key hash", () => {
  const key = "example-master-key";
  const hash = createHash("sha512").update(key).digest("hex");
  assert.equal(verifyPaydunyaHash(hash, key), true);
  assert.equal(verifyPaydunyaHash(hash, "another-key"), false);
  assert.equal(verifyPaydunyaHash("invalid", key), false);
});

test("PayDunya parses urlencoded callback data only as an object", () => {
  assert.deepEqual(parsePaydunyaCallback({ data: "{\"status\":\"success\",\"token\":\"abc123\"}" }), {
    status: "success",
    token: "abc123",
  });
  assert.deepEqual(parsePaydunyaCallback({ status: "success", token: "abc123" }), {
    status: "success",
    token: "abc123",
  });
  assert.equal(parsePaydunyaCallback({ data: "not-json" }), null);
});
