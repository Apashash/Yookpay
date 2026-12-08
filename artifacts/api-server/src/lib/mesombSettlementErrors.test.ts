import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getMeSombSettlementFailureCode,
  MeSombSettlementError,
} from "./mesombSettlementErrors";

test("MeSomb settlement diagnostics return safe categorized failures", () => {
  assert.equal(
    getMeSombSettlementFailureCode(new MeSombSettlementError("amount_mismatch")),
    "amount_mismatch",
  );
  assert.equal(
    getMeSombSettlementFailureCode(
      new Error("Country wallet missing during settlement"),
    ),
    "wallet_missing",
  );
  assert.equal(
    getMeSombSettlementFailureCode(Object.assign(new Error("database error"), {
      code: "ECONNRESET",
    })),
    "runtime_code_ECONNRESET",
  );
  assert.equal(
    getMeSombSettlementFailureCode(new Error("message that must not be logged")),
    "unexpected_processing_error",
  );
});
