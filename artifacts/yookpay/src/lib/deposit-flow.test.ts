import assert from "node:assert/strict";
import { test } from "node:test";
import { getDepositContinuation } from "./deposit-flow";

test("Wave payment links open the provider directly", () => {
  assert.deepEqual(
    getDepositContinuation({
      transaction: { status: "PENDING" },
      pending: true,
      flow: "WAVE",
      smsLink: "https://wave.example/confirm",
    }),
    { kind: "external", url: "https://wave.example/confirm" },
  );
});

test("QMoney keeps its OTP confirmation page available", () => {
  assert.deepEqual(
    getDepositContinuation({
      transaction: { status: "PENDING" },
      pending: true,
      flow: "QMONEY",
      smsLink: "https://qmoney.example/confirm",
    }),
    { kind: "confirmation" },
  );
});

test("QR deposits stay on the page that displays the QR code", () => {
  assert.deepEqual(
    getDepositContinuation({
      transaction: { status: "PENDING" },
      pending: true,
      flow: "SOFTPAY",
      qrCodeDataUrl: "data:image/png;base64,abc",
    }),
    { kind: "confirmation" },
  );
});

test("a single operator action link opens the provider directly", () => {
  assert.deepEqual(
    getDepositContinuation({
      transaction: { status: "PENDING" },
      pending: true,
      actionLinks: [{ url: "https://operator.example/confirm" }],
    }),
    { kind: "external", url: "https://operator.example/confirm" },
  );
});

test("terminal deposits go to transaction history", () => {
  assert.deepEqual(
    getDepositContinuation({
      transaction: { status: "SUCCESS" },
      pending: false,
    }),
    { kind: "history" },
  );
});
