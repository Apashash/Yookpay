import { strict as assert } from "node:assert";
import { test } from "node:test";
import { DEFAULT_MIN_EXCHANGE_XAF, getMinExchangeAmount, roundUpMinimumAmount } from "./fxRates";

test("getMinExchangeAmount uses the existing XAF default", async () => {
  assert.equal(await getMinExchangeAmount("XAF"), DEFAULT_MIN_EXCHANGE_XAF);
});

test("getMinExchangeAmount accepts the admin-configured XAF minimum", async () => {
  assert.equal(await getMinExchangeAmount("XAF", 25_000), 25_000);
});

test("rounds USDT exchange minimums to cents and fiat minimums to whole units", () => {
  assert.equal(roundUpMinimumAmount(26.666666, "USDT"), 26.67);
  assert.equal(roundUpMinimumAmount(16_000, "XAF"), 16_000);
  assert.equal(roundUpMinimumAmount(16_000.01, "CDF"), 16_001);
});
