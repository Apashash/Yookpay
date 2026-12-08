import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getSafeMeSombLogReference,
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

test("MeSomb log references cannot inject arbitrary log text", () => {
  assert.equal(getSafeMeSombLogReference("YPY-MXEBHYCR-H67EU4"), "YPY-MXEBHYCR-H67EU4");
  assert.equal(getSafeMeSombLogReference("reference\nforged-entry"), "invalid");
});
