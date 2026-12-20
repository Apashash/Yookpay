import assert from "node:assert/strict";
import test from "node:test";
import { calculateFeeWithRate, FEE_TABLE, includeTaxInMerchantFee, type Country, type Operator } from "./feeService";

test("includes country tax on the complete merchant fee for deposits", () => {
  const base = calculateFeeWithRate(5000, "CM", "MTN", "DEPOSIT", 0.015);
  const taxed = includeTaxInMerchantFee(base, "DEPOSIT", 19.25);

  assert.equal(base.feeAmount, 75);
  assert.equal(taxed.feeAmount, 89);
  assert.equal(taxed.netAmount, 4911);
  assert.equal(taxed.feeRate, 0.015 * 1.1925);
});

test("includes country tax on the complete merchant fee for withdrawals", () => {
  const base = calculateFeeWithRate(5000, "CM", "MTN", "WITHDRAWAL", 0.015);
  const taxed = includeTaxInMerchantFee(base, "WITHDRAWAL", 18);

  assert.equal(taxed.feeAmount, 89);
  assert.equal(taxed.netAmount, 5089);
});

test("keeps zero tax unchanged and rejects invalid tax rates", () => {
  const base = calculateFeeWithRate(5000, "CM", "MTN", "DEPOSIT", 0.015);

  assert.equal(includeTaxInMerchantFee(base, "DEPOSIT", 0), base);
  assert.throws(() => includeTaxInMerchantFee(base, "DEPOSIT", -1), /between 0 and 100/);
  assert.throws(() => includeTaxInMerchantFee(base, "DEPOSIT", 101), /between 0 and 100/);
});

test("covers newly returned Afribapay routes with the provisional XOF fee baseline", () => {
  const routes: Array<[Country, Operator]> = [
    ["NE", "AMANATA"],
    ["NE", "NITA"],
    ["NE", "ZAMANI"],
    ["SN", "EMONEY"],
    ["TG", "YAS"],
  ];

  for (const [country, operator] of routes) {
    const config = FEE_TABLE[country][operator];
    assert.ok(config?.DEPOSIT, `${country}:${operator} needs a deposit fee`);
    assert.ok(config?.WITHDRAWAL, `${country}:${operator} needs a withdrawal fee row`);
    assert.equal(config.DEPOSIT.rate, 0.019);
    assert.equal(config.WITHDRAWAL.rate, 0.019);
  }
});
