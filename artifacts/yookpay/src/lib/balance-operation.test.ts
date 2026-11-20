import assert from "node:assert/strict";
import { test } from "node:test";
import { amountToCents, applyBalanceOperation, centsToAmount } from "./balance-operation";

test("calculates replacement, addition and reduction exactly in cents", () => {
  assert.equal(applyBalanceOperation("1500000.00", "125.50", "SET"), "125.50");
  assert.equal(applyBalanceOperation("1500000.00", "125.50", "ADD"), "1500125.50");
  assert.equal(applyBalanceOperation("1500000.00", "125.50", "SUBTRACT"), "1499874.50");
  assert.equal(applyBalanceOperation("0.30", "0.20", "ADD"), "0.50");
  assert.equal(applyBalanceOperation("0.30", "0.20", "SUBTRACT"), "0.10");
});

test("rejects negative results, overflow and invalid decimal input", () => {
  assert.equal(applyBalanceOperation("10.00", "10.01", "SUBTRACT"), null);
  assert.equal(applyBalanceOperation("9999999999999999.99", "0.01", "ADD"), null);
  assert.equal(applyBalanceOperation("10.00", "1.234", "ADD"), null);
  assert.equal(amountToCents("9999999999999999.99"), 999_999_999_999_999_999n);
  assert.equal(centsToAmount(999_999_999_999_999_999n), "9999999999999999.99");
});
