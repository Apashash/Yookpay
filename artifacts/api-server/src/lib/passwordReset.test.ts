import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPasswordResetUrl,
  createPasswordResetCode,
  createPasswordResetToken,
  hashPasswordResetCode,
  hashPasswordResetToken,
  isPasswordResetEmailConfigured,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
} from "./passwordReset";

test("password reset tokens are random, URL-safe, and stored as SHA-256 hashes", () => {
  const first = createPasswordResetToken();
  const second = createPasswordResetToken();

  assert.match(first, /^[A-Za-z0-9_-]{40,}$/);
  assert.notEqual(first, second);
  assert.match(hashPasswordResetToken(first), /^[a-f0-9]{64}$/);
  assert.notEqual(hashPasswordResetToken(first), first);
});

test("password reset codes are six digits and stored as salted keyed hashes", () => {
  const code = createPasswordResetCode();
  const firstHash = hashPasswordResetCode(code, 42, "test-session-secret");
  const secondHash = hashPasswordResetCode(code, 42, "test-session-secret");

  assert.match(code, /^\d{6}$/);
  assert.match(firstHash, /^[a-f0-9]{64}$/);
  assert.notEqual(firstHash, secondHash);
  assert.equal(verifyPasswordResetCode(code, 42, firstHash, "test-session-secret"), true);
  const wrongCode = code === "000000" ? "000001" : "000000";
  assert.equal(verifyPasswordResetCode(wrongCode, 42, firstHash, "test-session-secret"), false);
  assert.equal(verifyPasswordResetCode(code, 43, firstHash, "test-session-secret"), false);
  assert.equal(verifyPasswordResetCode(code, 42, firstHash, "wrong-secret"), false);
});

test("password reset URLs place the code in the fragment for autofill", () => {
  const linkToken = "a".repeat(43);
  const url = new URL(buildPasswordResetUrl("012345", "https://backoffice.yookpay.com", false, linkToken));

  assert.equal(url.origin, "https://backoffice.yookpay.com");
  assert.equal(url.pathname, "/reset-password");
  assert.equal(url.search, "");
  const fragment = new URLSearchParams(url.hash.slice(1));
  assert.equal(fragment.get("code"), "012345");
  assert.equal(fragment.get("link"), linkToken);
  assert.throws(() => buildPasswordResetUrl("123", "https://backoffice.yookpay.com"));
  assert.throws(() => buildPasswordResetUrl("012345", "https://backoffice.yookpay.com", false, "not-a-token"));
});

test("production reset links reject non-HTTPS origins", () => {
  assert.throws(
    () => buildPasswordResetUrl("123456", "http://localhost:5000", true),
    /YookPay HTTPS/,
  );
  assert.throws(
    () => buildPasswordResetUrl("123456", "https://evil.example", true),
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

test("Resend receives the six-digit code and autofill link", async () => {
  let requestBody: Record<string, unknown> | undefined;
  await sendPasswordResetEmail(
    "user@example.test",
    "https://example.test/reset-password#code=012345&link=abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG",
    "012345",
    {
    apiKey: "test-key",
    fromEmail: "YookPay <reset@example.test>",
    fetcher: async (_input, init) => {
      requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(null, { status: 200 });
    },
    },
  );

  assert.deepEqual(requestBody?.to, ["user@example.test"]);
  assert.match(String(requestBody?.text), /012345/);
  assert.match(String(requestBody?.text), /#code=012345&link=/);
  assert.match(String(requestBody?.text), /préremplir votre adresse email et le code/);
  assert.match(String(requestBody?.text), /Lien à copier si le bouton ne s’ouvre pas/);
  assert.match(String(requestBody?.text), /Lien à copier si le bouton ne s’ouvre pas\s*:[\s\S]*#code=012345&link=/);
  assert.match(String(requestBody?.text), /Contactez le service client : support@yookpay\.com/);
  const html = String(requestBody?.html);
  assert.match(html, /role="button"/);
  assert.match(html, /background-color:#d7ee81/);
  assert.match(html, /Si le bouton ne s’ouvre pas, copiez le lien complet/);
  assert.match(html, /https:\/\/example\.test\/reset-password#code=012345&amp;link=/);
  assert.match(html, /href="mailto:support@yookpay\.com"[^>]*>support@yookpay\.com<\/a>/);
  assert.equal(requestBody?.from, "YookPay <reset@example.test>");
});

test("Resend delivery failures are surfaced to the caller", async () => {
  await assert.rejects(
    sendPasswordResetEmail("user@example.test", "https://example.test/reset-password#code=012345", "012345", {
      apiKey: "test-key",
      fromEmail: "YookPay <reset@example.test>",
      fetcher: async () => new Response(null, { status: 401 }),
    }),
    (error: { code?: string; status?: number }) =>
      error.code === "RESEND_EMAIL_FAILED" && error.status === 401,
  );
});
