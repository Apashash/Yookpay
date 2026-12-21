import assert from "node:assert/strict";
import test from "node:test";
import { calculateConversionAmounts, resolveConversionFeePair } from "./conversionFeeMath";

test("resolves directed intra-CFA routes and grouped CDF routes", () => {
  assert.equal(resolveConversionFeePair("XAF", "XAF"), "XAF:XAF");
  assert.equal(resolveConversionFeePair("XOF", "XOF"), "XOF:XOF");
  assert.equal(resolveConversionFeePair("XAF", "XOF"), "XAF:XOF");
  assert.equal(resolveConversionFeePair("XOF", "XAF"), "XOF:XAF");
  assert.equal(resolveConversionFeePair("CDF", "XOF"), "CDF:CFA");
  assert.equal(resolveConversionFeePair("XAF", "CDF"), "CFA:CDF");
  assert.equal(resolveConversionFeePair("XAF", "USDT"), "CFA:USDT");
  assert.equal(resolveConversionFeePair("USDT", "XOF"), "USDT:CFA");
  assert.equal(resolveConversionFeePair("CDF", "USDT"), "CFA:USDT");
  assert.equal(resolveConversionFeePair("USDT", "CDF"), "USDT:CFA");
  assert.equal(resolveConversionFeePair("GMD", "USDT"), null);
});

test("deducts the provider fee and margin before converting", () => {
  assert.deepEqual(calculateConversionAmounts(10_000, 1, 0.01, 0.01), {
    providerFee: 100,
    margin: 100,
    feeAmount: 200,
    netSourceAmount: 9_800,
    convertedAmount: 9_800,
  });
});

test("rounds each fee to currency precision", () => {
  assert.deepEqual(calculateConversionAmounts(105, 600, 0.01, 0.01), {
    providerFee: 1.05,
    margin: 1.05,
    feeAmount: 2.1,
    netSourceAmount: 102.9,
    convertedAmount: 61_740,
  });
});
