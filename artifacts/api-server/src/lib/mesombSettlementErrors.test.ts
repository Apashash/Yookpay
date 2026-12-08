import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getMeSombSettlementAmountDiagnostic,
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

test("MeSomb amount mismatch diagnostics contain only sanitized numeric fields", () => {
  const error = new MeSombSettlementError("amount_mismatch", {
    expectedAmount: 104,
    receivedAmount: 102,
    fees: 2,
    transactionAmountAfterFees: 102,
  });
  assert.equal(
    getMeSombSettlementAmountDiagnostic(error),
    "expected=104.00 received=102.00 fees=2.00 trxamount=102.00",
  );
  assert.equal(
    getMeSombSettlementAmountDiagnostic(new MeSombSettlementError("reference_mismatch")),
    null,
  );
  assert.equal(
    getMeSombSettlementAmountDiagnostic(new MeSombSettlementError("amount_mismatch", {
      expectedAmount: Number.NaN,
      receivedAmount: Number.POSITIVE_INFINITY,
      fees: null,
      transactionAmountAfterFees: 0,
    })),
    "expected=invalid received=invalid fees=unavailable trxamount=0.00",
  );
});

test("MeSomb log references cannot inject arbitrary log text", () => {
  assert.equal(getSafeMeSombLogReference("YPY-MXEBHYCR-H67EU4"), "YPY-MXEBHYCR-H67EU4");
  assert.equal(getSafeMeSombLogReference("reference\nforged-entry"), "invalid");
});
