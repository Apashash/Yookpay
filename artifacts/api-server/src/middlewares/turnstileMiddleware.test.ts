import assert from "node:assert/strict";
import { test } from "node:test";
import { checkTurnstileToken } from "./turnstileMiddleware";

test("fails closed when Turnstile secret is missing", async () => {
  const previousSecret = process.env.TURNSTILE_SECRET_KEY;
  delete process.env.TURNSTILE_SECRET_KEY;
  try {
    assert.equal(await checkTurnstileToken("token", "login"), "not_configured");
  } finally {
    if (previousSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = previousSecret;
  }
});

test("accepts only successful tokens for the expected action and hostname", async () => {
  const previousSecret = process.env.TURNSTILE_SECRET_KEY;
  const previousEnvironment = process.env.NODE_ENV;
  const previousFetch = global.fetch;
  process.env.TURNSTILE_SECRET_KEY = "test-turnstile-secret-".padEnd(32, "x");
  process.env.NODE_ENV = "production";
  global.fetch = async () => new Response(JSON.stringify({
    success: true,
    action: "payment",
    hostname: "yookpay.com",
  }), { status: 200, headers: { "Content-Type": "application/json" } });

  try {
    assert.equal(await checkTurnstileToken("valid-token", "payment"), "valid");
    assert.equal(await checkTurnstileToken("valid-token", "login"), "invalid");
  } finally {
    global.fetch = previousFetch;
    if (previousSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = previousSecret;
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});

test("accepts the payment subdomain as a production Turnstile hostname", async () => {
  const previousSecret = process.env.TURNSTILE_SECRET_KEY;
  const previousEnvironment = process.env.NODE_ENV;
  const previousFetch = global.fetch;
  process.env.TURNSTILE_SECRET_KEY = "test-turnstile-secret-".padEnd(32, "x");
  process.env.NODE_ENV = "production";
  global.fetch = async () => new Response(JSON.stringify({
    success: true,
    action: "payment",
    hostname: "pay.yookpay.com",
  }), { status: 200, headers: { "Content-Type": "application/json" } });

  try {
    assert.equal(await checkTurnstileToken("valid-token", "payment"), "valid");
  } finally {
    global.fetch = previousFetch;
    if (previousSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = previousSecret;
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  }
});
