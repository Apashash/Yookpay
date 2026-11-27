import assert from "node:assert/strict";
import { test } from "node:test";
import { preservePixPayPhone } from "./pixpay";

test("sends the entered PixPay phone number unchanged", () => {
  assert.equal(preservePixPayPhone("687 194 830"), "687 194 830");
  assert.equal(preservePixPayPhone("0687194830"), "0687194830");
});
