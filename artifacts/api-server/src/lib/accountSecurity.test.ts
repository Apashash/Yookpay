import assert from "node:assert/strict";
import test from "node:test";
import {
  createAccountSecurityCode,
  hashAccountSecurityCode,
  isAccountSecurityEmailConfigured,
  sendAccountSecurityCodeEmail,
  verifyAccountSecurityCode,
} from "./accountSecurity";

test("account security codes are six digits and bound to account and action", () => {
  const code = createAccountSecurityCode();
  const hash = hashAccountSecurityCode(code, 42, "changePassword", "test-session-secret");

  assert.match(code, /^\d{6}$/);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(verifyAccountSecurityCode(code, 42, "changePassword", hash, "test-session-secret"), true);
  assert.equal(verifyAccountSecurityCode(code, 43, "changePassword", hash, "test-session-secret"), false);
  assert.equal(verifyAccountSecurityCode(code, 42, "deleteAccount", hash, "test-session-secret"), false);
  assert.equal(verifyAccountSecurityCode(code, 42, "changePassword", hash, "wrong-secret"), false);
});

test("account security email configuration requires a sender and Resend key", () => {
  assert.equal(isAccountSecurityEmailConfigured({
    RESEND_API_KEY: "test-key",
    RESEND_FROM_EMAIL: "YookPay <security@example.test>",
  }), true);
  assert.equal(isAccountSecurityEmailConfigured({ RESEND_API_KEY: "test-key" }), false);
});

test("security email describes the requested action and support contact", async () => {
  let body: Record<string, unknown> | undefined;
  await sendAccountSecurityCodeEmail("user@example.test", "012345", "deleteAccount", {
    apiKey: "test-key",
    fromEmail: "YookPay <security@example.test>",
    fetcher: async (_input, init) => {
      body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(null, { status: 200 });
    },
  });

  assert.deepEqual(body?.to, ["user@example.test"]);
  assert.equal(body?.subject, "Code de confirmation de suppression de votre compte YookPay");
  assert.match(String(body?.text), /012345/);
  assert.match(String(body?.text), /supprimer définitivement votre compte/);
  assert.match(String(body?.text), /support@yookpay\.com/);
});

test("password-change email names the password action", async () => {
  let body: Record<string, unknown> | undefined;
  await sendAccountSecurityCodeEmail("user@example.test", "654321", "changePassword", {
    apiKey: "test-key",
    fromEmail: "YookPay <security@example.test>",
    fetcher: async (_input, init) => {
      body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(null, { status: 200 });
    },
  });

  assert.equal(body?.subject, "Code de sécurité pour votre mot de passe YookPay");
  assert.match(String(body?.text), /modifier le mot de passe de votre compte/);
});

test("account security email delivery failures are returned to the caller", async () => {
  await assert.rejects(
    sendAccountSecurityCodeEmail("user@example.test", "012345", "changePassword", {
      apiKey: "test-key",
      fromEmail: "YookPay <security@example.test>",
      fetcher: async () => new Response(null, { status: 401 }),
    }),
    (error: { code?: string; status?: number }) =>
      error.code === "RESEND_EMAIL_FAILED" && error.status === 401,
  );
});
