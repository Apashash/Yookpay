import assert from "node:assert/strict";
import { test } from "node:test";
import {
  customFetch,
  resetCsrfToken,
  setBaseUrl,
} from "../src/custom-fetch.ts";

test("customFetch retries one network failure for safe requests", async () => {
  const originalFetch = globalThis.fetch;
  let attempts = 0;
  resetCsrfToken();
  setBaseUrl(null);

  globalThis.fetch = async () => {
    attempts += 1;
    if (attempts === 1) throw new TypeError("Load failed");
    return new Response(JSON.stringify({ status: "ok" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const response = await customFetch<{ status: string }>("/healthz");
    assert.deepEqual(response, { status: "ok" });
    assert.equal(attempts, 2);
  } finally {
    globalThis.fetch = originalFetch;
    resetCsrfToken();
    setBaseUrl(null);
  }
});

test("customFetch never retries a login POST after a network failure", async () => {
  const originalFetch = globalThis.fetch;
  const csrfToken = "csrf-token-value-1234567890123456789012345678901234567890";
  let csrfAttempts = 0;
  let loginAttempts = 0;
  resetCsrfToken();
  setBaseUrl(null);

  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (url === "/api/auth/csrf" && method === "GET") {
      csrfAttempts += 1;
      return new Response(JSON.stringify({ csrfToken }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/auth/login" && method === "POST") {
      loginAttempts += 1;
      throw new TypeError("Load failed");
    }
    throw new Error(`Unexpected request: ${method} ${url}`);
  };

  try {
    await assert.rejects(
      customFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "admin@example.com",
          password: "not-a-real-password",
        }),
      }),
      /Load failed/,
    );
    assert.equal(csrfAttempts, 1);
    assert.equal(loginAttempts, 1);
  } finally {
    globalThis.fetch = originalFetch;
    resetCsrfToken();
    setBaseUrl(null);
  }
});
