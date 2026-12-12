import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ACCOUNTPE_VERIFIED_CATALOG,
  getAccountPeMethod,
  isExcludedAccountPeMethod,
} from "./accountpe";

test("AccountPe/SwychPe provider names are never exposed as Cameroon operators", async () => {
  assert.deepEqual(ACCOUNTPE_VERIFIED_CATALOG.CM, ["ORANGE", "MTN"]);
  assert.equal(isExcludedAccountPeMethod("CM", "SWYCHPE"), true);
  assert.equal(isExcludedAccountPeMethod("CM", "ACCOUNTPE"), true);
  assert.equal(isExcludedAccountPeMethod("CM", "MTN"), false);
  assert.equal(await getAccountPeMethod("CM", "SWYCHPE"), null);
  assert.equal(await getAccountPeMethod("CM", "ACCOUNTPE"), null);
});
