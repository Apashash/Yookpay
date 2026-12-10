import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ADMIN_ACTION_PIN_TOKEN_HEADER,
  customFetch,
  resetCsrfToken,
  setAdminActionPinPromptHandler,
  setBaseUrl,
} from "../src/custom-fetch.ts";

test("customFetch asks for a PIN, verifies it and retries only the requested admin action", async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; headers: Headers; body: string }> = [];
  let verificationBody: Record<string, unknown> | null = null;

  resetCsrfToken();
  setBaseUrl(null);
  setAdminActionPinPromptHandler(async (verify) => verify("0042"));
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, method, headers, body });

    if (url === "/api/auth/csrf") {
      return new Response(JSON.stringify({ csrfToken: "csrf-token-value-1234567890123456789012345678901234567890" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/admin/action-pin/verify") {
      verificationBody = JSON.parse(body) as Record<string, unknown>;
      return new Response(JSON.stringify({ actionToken: "one-use-action-token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/admin/transactions/123/status" && !headers.has(ADMIN_ACTION_PIN_TOKEN_HEADER)) {
      return new Response(JSON.stringify({
        code: "ADMIN_ACTION_PIN_REQUIRED",
        message: "Code requis.",
      }), {
        status: 428,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/admin/transactions/123/status") {
      assert.equal(headers.get(ADMIN_ACTION_PIN_TOKEN_HEADER), "one-use-action-token");
      return new Response(JSON.stringify({ status: "REJECTED" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw new Error(`Unexpected URL ${url}`);
  };

  try {
    const result = await customFetch<{ status: string }>("/api/admin/transactions/123/status", {
      method: "PATCH",
      body: JSON.stringify({ status: "REJECTED" }),
    });

    assert.deepEqual(result, { status: "REJECTED" });
    assert.deepEqual(verificationBody, {
      pin: "0042",
      method: "PATCH",
      path: "/api/admin/transactions/123/status",
    });
    assert.equal(calls.filter((call) => call.url === "/api/admin/transactions/123/status").length, 2);
    assert.equal(calls.at(-1)?.headers.get("x-csrf-token"), "csrf-token-value-1234567890123456789012345678901234567890");
  } finally {
    globalThis.fetch = originalFetch;
    setAdminActionPinPromptHandler(null);
    resetCsrfToken();
    setBaseUrl(null);
  }
});
