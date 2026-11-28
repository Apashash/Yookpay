import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCOUNT_NUMBER_PATTERN,
  generateAccountNumber,
  isAccountNumberDuplicateError,
} from "./accountNumber";

test("generates public account numbers as nine decimal digits", () => {
  for (let index = 0; index < 100; index += 1) {
    assert.match(generateAccountNumber(), ACCOUNT_NUMBER_PATTERN);
  }
});

test("only retries collisions on the public account number index", () => {
  assert.equal(isAccountNumberDuplicateError({
    code: "ER_DUP_ENTRY",
    message: "Duplicate entry for key 'users.users_account_number_uq'",
  }), true);
  assert.equal(isAccountNumberDuplicateError({
    code: "ER_DUP_ENTRY",
    message: "Duplicate entry for key 'users.email'",
  }), false);
});
