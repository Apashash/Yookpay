import assert from "node:assert/strict";
import test from "node:test";
import { isSafePaymentReturnUrl } from "./paymentReturnUrl";

test("card payment returns stay on known YookPay origins", () => {
  assert.equal(isSafePaymentReturnUrl("https://backoffice-ashtech.yookpay.com/transactions", "production"), true);
  assert.equal(isSafePaymentReturnUrl("https://pay.yookpay.com/pay/token", "production"), true);
  assert.equal(isSafePaymentReturnUrl("https://attacker.example/steal", "production"), false);
  assert.equal(isSafePaymentReturnUrl("javascript:alert(1)", "production"), false);
  assert.equal(isSafePaymentReturnUrl("https://user:pass@yookpay.com/transactions", "production"), false);
  assert.equal(isSafePaymentReturnUrl("https://yookpay.com/transactions#other", "production"), false);
});

test("local payment return origins are allowed only outside production", () => {
  assert.equal(isSafePaymentReturnUrl("http://localhost:5000/transactions", "development"), true);
  assert.equal(isSafePaymentReturnUrl("http://127.0.0.1:5000/transactions", "test"), true);
  assert.equal(isSafePaymentReturnUrl("https://workspace.replit.dev/transactions", "development"), true);
  assert.equal(isSafePaymentReturnUrl("http://localhost:5000/transactions", "production"), false);
  assert.equal(isSafePaymentReturnUrl("https://workspace.replit.dev/transactions", "production"), false);
});
