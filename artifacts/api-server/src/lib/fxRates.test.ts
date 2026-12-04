import { strict as assert } from "node:assert";
import { test } from "node:test";
import { DEFAULT_MIN_EXCHANGE_XAF, getMinExchangeAmount } from "./fxRates";

test("getMinExchangeAmount uses the existing XAF default", async () => {
  assert.equal(await getMinExchangeAmount("XAF"), DEFAULT_MIN_EXCHANGE_XAF);
});

test("getMinExchangeAmount accepts the admin-configured XAF minimum", async () => {
  assert.equal(await getMinExchangeAmount("XAF", 25_000), 25_000);
});
