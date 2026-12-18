import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ADMIN_ACTION_PIN_TOKEN_HEADER,
  ADMIN_PANEL_ACCESS_TOKEN_HEADER,
  customFetch,
  getAdminPanelAccessToken,
  resetCsrfToken,
  setAdminActionPinPromptHandler,
  setAdminPanelAccessPinPromptHandler,
  setAdminPanelAccessToken,
  setBaseUrl,
} from "../src/custom-fetch.ts";

test("customFetch prompts for the admin panel PIN, then attaches the short-lived access token", async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; headers: Headers; body: string }> = [];
  let verificationBody: Record<string, unknown> | null = null;

  resetCsrfToken();
  setBaseUrl(null);
  setAdminPanelAccessToken(null);
  setAdminActionPinPromptHandler(null);
  setAdminPanelAccessPinPromptHandler(async (verify) => verify("0042"));
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url, method, headers, body });

    if (url === "/api/admin/panel-access/check" && !headers.has(ADMIN_PANEL_ACCESS_TOKEN_HEADER)) {
      return new Response(JSON.stringify({
        code: "ADMIN_PANEL_PIN_REQUIRED",
        message: "Saisissez le PIN.",
      }), {
        status: 428,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/auth/csrf") {
      return new Response(JSON.stringify({ csrfToken: "csrf-token-value-1234567890123456789012345678901234567890" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/admin/access-pin/verify") {
      assert.equal(headers.get("x-csrf-token"), "csrf-token-value-1234567890123456789012345678901234567890");
      verificationBody = JSON.parse(body) as Record<string, unknown>;
      return new Response(JSON.stringify({ accessToken: "panel-access-token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/admin/panel-access/check") {
      assert.equal(headers.get(ADMIN_PANEL_ACCESS_TOKEN_HEADER), "panel-access-token");
      return new Response(JSON.stringify({ access: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/admin/users") {
      assert.equal(headers.get(ADMIN_PANEL_ACCESS_TOKEN_HEADER), "panel-access-token");
      return new Response(JSON.stringify({ users: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw new Error(`Unexpected URL ${url}`);
  };

  try {
    const result = await customFetch<{ access: boolean }>("/api/admin/panel-access/check");

    assert.deepEqual(result, { access: true });
    assert.deepEqual(verificationBody, { pin: "0042" });
    assert.equal(calls.filter((call) => call.url === "/api/admin/panel-access/check").length, 2);
    assert.equal(getAdminPanelAccessToken(), "panel-access-token");
    await customFetch("/api/admin/users");
  } finally {
    globalThis.fetch = originalFetch;
    setAdminPanelAccessPinPromptHandler(null);
    setAdminPanelAccessToken(null);
    resetCsrfToken();
    setBaseUrl(null);
  }
});

test("customFetch asks for a PIN, verifies it and retries only the requested admin action", async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; headers: Headers; body: string }> = [];
  let verificationBody: Record<string, unknown> | null = null;

  resetCsrfToken();
  setBaseUrl(null);
  setAdminPanelAccessToken(null);
  setAdminPanelAccessPinPromptHandler(async (verify) => verify("0042"));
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
      assert.equal(headers.get(ADMIN_PANEL_ACCESS_TOKEN_HEADER), "panel-access-token");
      verificationBody = JSON.parse(body) as Record<string, unknown>;
      return new Response(JSON.stringify({ actionToken: "one-use-action-token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url === "/api/admin/access-pin/verify") {
      return new Response(JSON.stringify({ accessToken: "panel-access-token" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (
      url === "/api/admin/transactions/123/status" &&
      !headers.has(ADMIN_PANEL_ACCESS_TOKEN_HEADER)
    ) {
      return new Response(JSON.stringify({
        code: "ADMIN_PANEL_PIN_REQUIRED",
        message: "Code d’accès requis.",
      }), {
        status: 428,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (
      url === "/api/admin/transactions/123/status" &&
      !headers.has(ADMIN_ACTION_PIN_TOKEN_HEADER)
    ) {
      assert.equal(headers.get(ADMIN_PANEL_ACCESS_TOKEN_HEADER), "panel-access-token");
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
      assert.equal(headers.get(ADMIN_PANEL_ACCESS_TOKEN_HEADER), "panel-access-token");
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
    assert.equal(calls.filter((call) => call.url === "/api/admin/transactions/123/status").length, 3);
    assert.equal(calls.at(-1)?.headers.get("x-csrf-token"), "csrf-token-value-1234567890123456789012345678901234567890");
  } finally {
    globalThis.fetch = originalFetch;
    setAdminActionPinPromptHandler(null);
    setAdminPanelAccessPinPromptHandler(null);
    setAdminPanelAccessToken(null);
    resetCsrfToken();
    setBaseUrl(null);
  }
});
