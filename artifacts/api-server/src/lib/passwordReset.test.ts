import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPasswordResetUrl,
  createPasswordResetToken,
  hashPasswordResetToken,
  isPasswordResetEmailConfigured,
  sendPasswordResetEmail,
} from "./passwordReset";

test("password reset tokens are random, URL-safe, and stored as SHA-256 hashes", () => {
  const first = createPasswordResetToken();
  const second = createPasswordResetToken();

  assert.match(first, /^[A-Za-z0-9_-]{40,}$/);
  assert.notEqual(first, second);
  assert.match(hashPasswordResetToken(first), /^[a-f0-9]{64}$/);
  assert.notEqual(hashPasswordResetToken(first), first);
});

test("password reset URLs use the configured origin and encode the token", () => {
  const url = new URL(buildPasswordResetUrl("a+b/c", "https://backoffice.yookpay.com"));

  assert.equal(url.origin, "https://backoffice.yookpay.com");
  assert.equal(url.pathname, "/reset-password");
  assert.equal(url.searchParams.get("token"), "a+b/c");
});

test("production reset links reject non-HTTPS origins", () => {
  assert.throws(
    () => buildPasswordResetUrl("token", "http://localhost:5000", true),
    /YookPay HTTPS/,
  );
  assert.throws(
    () => buildPasswordResetUrl("token", "https://evil.example", true),
    /YookPay HTTPS/,
  );
});

test("email provider readiness checks require key, sender, and base URL", () => {
  assert.equal(isPasswordResetEmailConfigured({
    RESEND_API_KEY: "test-key",
    RESEND_FROM_EMAIL: "YookPay <reset@example.test>",
    PASSWORD_RESET_BASE_URL: "https://example.test",
  }), true);
  assert.equal(isPasswordResetEmailConfigured({ RESEND_API_KEY: "test-key" }), false);
});

test("Resend receives only the intended recipient and reset link", async () => {
  let requestBody: Record<string, unknown> | undefined;
  await sendPasswordResetEmail("user@example.test", "https://example.test/reset-password?token=abc", {
    apiKey: "test-key",
    fromEmail: "YookPay <reset@example.test>",
    fetcher: async (_input, init) => {
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(null, { status: 200 });
    },
  });

  assert.deepEqual(requestBody?.to, ["user@example.test"]);
  assert.match(String(requestBody?.text), /token=abc/);
  assert.equal(requestBody?.from, "YookPay <reset@example.test>");
});

test("Resend delivery failures are surfaced to the caller", async () => {
  await assert.rejects(
    sendPasswordResetEmail("user@example.test", "https://example.test/reset-password?token=abc", {
      apiKey: "test-key",
      fromEmail: "YookPay <reset@example.test>",
      fetcher: async () => new Response(null, { status: 401 }),
    }),
    (error: { code?: string; status?: number }) =>
      error.code === "RESEND_EMAIL_FAILED" && error.status === 401,
  );
});
