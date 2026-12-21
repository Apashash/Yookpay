import assert from "node:assert/strict";
import test from "node:test";
import { parseCurrencyMinimum, transactionMinimumConfigKey } from "./transactionMinimums";

test("parses positive deposit and withdrawal minimums", () => {
  assert.deepEqual(parseCurrencyMinimum({ deposit: 500, withdrawal: 250 }), {
    deposit: 500,
    withdrawal: 250,
  });
});

test("rejects missing, zero, negative, and non-numeric minimums", () => {
  assert.equal(parseCurrencyMinimum({ deposit: 0, withdrawal: 1 }), null);
  assert.equal(parseCurrencyMinimum({ deposit: 1, withdrawal: -1 }), null);
  assert.equal(parseCurrencyMinimum({ deposit: "invalid", withdrawal: 1 }), null);
  assert.equal(parseCurrencyMinimum(null), null);
});

test("builds a normalized storage key per currency", () => {
  assert.equal(transactionMinimumConfigKey("usdt"), "transaction_minimums:USDT");
});
