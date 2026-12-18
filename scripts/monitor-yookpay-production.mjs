import { setDefaultResultOrder } from "node:dns";

setDefaultResultOrder("ipv4first");

const ADMIN_ORIGIN = "https://ashtech-backadmin.yookpay.com";
const API_ORIGIN = "https://api.yookpay.com";
const REQUEST_TIMEOUT_MS = 15_000;
const RETRY_DELAY_MS = 1_000;

const checks = [
  {
    name: "admin page",
    url: ADMIN_ORIGIN,
    init: { method: "GET" },
    async validate(response) {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    },
  },
  {
    name: "API health",
    url: `${API_ORIGIN}/healthz`,
    init: { method: "GET" },
    async validate(response) {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json().catch(() => null);
      if (body?.status !== "ok") throw new Error("health response is invalid");
    },
  },
  {
    name: "CSRF and credentialed CORS",
    url: `${API_ORIGIN}/api/auth/csrf`,
    init: {
      method: "GET",
      headers: { Origin: ADMIN_ORIGIN, Accept: "application/json" },
    },
    async validate(response) {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (
        response.headers.get("access-control-allow-origin") !== ADMIN_ORIGIN
      ) {
        throw new Error("admin origin is not allowed");
      }
      if (response.headers.get("access-control-allow-credentials") !== "true") {
        throw new Error("credentialed CORS is not enabled");
      }
      if (!response.headers.get("cache-control")?.includes("no-store")) {
        throw new Error("CSRF response is cacheable");
      }
      const body = await response.json().catch(() => null);
      if (typeof body?.csrfToken !== "string" || body.csrfToken.length < 40) {
        throw new Error("CSRF response is invalid");
      }
    },
  },
  {
    name: "login CORS preflight",
    url: `${API_ORIGIN}/api/auth/login`,
    init: {
      method: "OPTIONS",
      headers: {
        Origin: ADMIN_ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,x-csrf-token",
      },
    },
    async validate(response) {
      if (response.status !== 204) throw new Error(`HTTP ${response.status}`);
      if (
        response.headers.get("access-control-allow-origin") !== ADMIN_ORIGIN
      ) {
        throw new Error("admin origin is not allowed");
      }
      if (response.headers.get("access-control-allow-credentials") !== "true") {
        throw new Error("credentialed CORS is not enabled");
      }
      const allowedMethods =
        response.headers.get("access-control-allow-methods") ?? "";
      if (
        !allowedMethods
          .split(",")
          .some((method) => method.trim().toUpperCase() === "POST")
      ) {
        throw new Error("POST is not allowed");
      }
      const allowedHeaders =
        response.headers.get("access-control-allow-headers") ?? "";
      const normalizedHeaders = allowedHeaders
        .toLowerCase()
        .split(",")
        .map((header) => header.trim());
      if (
        !normalizedHeaders.includes("content-type") ||
        !normalizedHeaders.includes("x-csrf-token")
      ) {
        throw new Error("login headers are not allowed");
      }
    },
  },
];

async function runCheck(check) {
  let firstFailure = null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const startedAt = Date.now();
    try {
      const response = await fetch(check.url, {
        ...check.init,
        redirect: "follow",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      await check.validate(response);
      console.log(
        `PASS ${check.name} attempt=${attempt} status=${response.status} duration_ms=${Date.now() - startedAt}`,
      );
      if (firstFailure) {
        return {
          name: check.name,
          state: "recovered",
          firstFailure,
        };
      }
      return { name: check.name, state: "passed" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      const cause =
        error instanceof Error && error.cause && typeof error.cause === "object"
          ? error.cause
          : null;
      const causeCode =
        cause && "code" in cause ? ` (${String(cause.code)})` : "";
      console.error(
        `FAIL ${check.name} attempt=${attempt} duration_ms=${Date.now() - startedAt}: ${message}${causeCode}`,
      );
      if (!firstFailure) firstFailure = message;
      if (attempt === 1) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }
  }

  return {
    name: check.name,
    state: "failed",
    firstFailure,
  };
}

const results = [];
for (const check of checks) {
  results.push(await runCheck(check));
}

const incidents = results.filter((result) => result.state !== "passed");
if (incidents.length > 0) {
  const summary = incidents
    .map((incident) => `${incident.name}: ${incident.state}`)
    .join("; ");
  console.error(`::error title=YookPay production availability::${summary}`);
  process.exitCode = 1;
} else {
  console.log(`All ${checks.length} production checks passed.`);
}
