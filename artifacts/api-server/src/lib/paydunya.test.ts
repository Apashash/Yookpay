import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  getPaydunyaChannel,
  normalizePaydunyaPhone,
  parsePaydunyaCallback,
  paydunyaFinalStatus,
  verifyPaydunyaHash,
} from "./paydunya";

test("PayDunya exposes documented deposit channels for YookPay operators", () => {
  assert.equal(getPaydunyaChannel("SN", "ORANGE", "DEPOSIT"), "orange-money-senegal");
  assert.equal(getPaydunyaChannel("CI", "WAVE", "DEPOSIT"), "wave-ci");
  assert.equal(getPaydunyaChannel("CM", "MTN", "DEPOSIT"), "mtn-cameroun");
  assert.equal(getPaydunyaChannel("GH", "MTN", "DEPOSIT"), null);
});

test("PayDunya withdrawal routes are limited to documented XOF modes", () => {
  assert.equal(getPaydunyaChannel("BJ", "MOOV", "WITHDRAWAL"), "moov-benin");
  assert.equal(getPaydunyaChannel("ML", "MOOV", "WITHDRAWAL"), null);
  assert.equal(getPaydunyaChannel("CM", "MTN", "WITHDRAWAL"), null);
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
