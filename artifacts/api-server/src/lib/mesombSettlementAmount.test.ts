import assert from "node:assert/strict";
import { test } from "node:test";
import { getMeSombSettlementAmount } from "./mesombSettlementAmount";

test("MeSomb deposits compare the requested total in trxamount", () => {
  assert.deepEqual(
    getMeSombSettlementAmount("DEPOSIT", {
      amount: 102,
      fees: 2,
      trxamount: 104,
    }),
    { amount: 104, field: "trxamount" },
  );
});

test("MeSomb deposits fall back to amount when trxamount is absent", () => {
  assert.deepEqual(
    getMeSombSettlementAmount("DEPOSIT", { amount: "100" }),
    { amount: 100, field: "amount" },
  );
});

test("MeSomb withdrawals continue to compare amount", () => {
  assert.deepEqual(
    getMeSombSettlementAmount("WITHDRAWAL", {
      amount: "98",
      fees: 2,
      trxamount: 100,
    }),
    { amount: 98, field: "amount" },
  );
});

test("an invalid present trxamount does not silently fall back to amount", () => {
  const result = getMeSombSettlementAmount("DEPOSIT", {
    amount: 104,
    trxamount: "not-a-number",
  });
  assert.equal(result.field, "trxamount");
  assert.ok(Number.isNaN(result.amount));
});
