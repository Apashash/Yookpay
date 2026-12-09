import assert from "node:assert/strict";
import test from "node:test";
import { runHostingerRelease } from "./hostinger-release.mjs";

const commit = "a".repeat(40);
const env = {
  HOSTINGER_API_TOKEN: "test-token",
  GITHUB_TOKEN: "github-test-token",
  GITHUB_SHA: commit,
  GITHUB_REF: "refs/heads/main",
  GITHUB_REPOSITORY: "Apashash/Yookpay",
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function buildDetails(state, hash = commit) {
  return {
    uuid: "build-123",
    state,
    created_at: "2026-12-09T11:00:00.000Z",
    options: {
      source_options: { commit: hash ? { hash } : null },
    },
  };
}

function createMockFetch({ activeBuild = false, autoDeployEnabled = false } = {}) {
  const calls = [];
  let buildPolls = 0;
  let currentAutoDeployEnabled = autoDeployEnabled;
  const fetchImpl = async (url, options = {}) => {
    const urlString = String(url);
    const method = options.method ?? "GET";
    calls.push({ url: urlString, method, body: options.body });

    if (urlString.endsWith("/repos/Apashash/Yookpay/commits/main")) {
      return jsonResponse({ sha: commit });
    }

    if (
      urlString.includes("/git/auto-deployments/settings") &&
      method === "GET"
    ) {
      return jsonResponse({ is_enabled: currentAutoDeployEnabled });
    }

    if (
      urlString.includes("/git/auto-deployments/settings") &&
      method === "PUT"
    ) {
      currentAutoDeployEnabled = JSON.parse(options.body).is_enabled;
      return new Response(null, { status: 200 });
    }

    if (urlString.includes("/nodejs/builds?")) {
      const data =
        activeBuild && urlString.includes("/api.yookpay.com/")
          ? [{ uuid: "active-build", state: "running" }]
          : [];
      return jsonResponse({ data });
    }

    if (urlString.endsWith("/nodejs/builds") && method === "POST") {
      currentAutoDeployEnabled = true;
      return jsonResponse({ uuid: "build-123", state: "pending" });
    }

    if (urlString.endsWith("/nodejs/builds/build-123")) {
      buildPolls += 1;
      return jsonResponse(buildDetails(buildPolls === 1 ? "running" : "completed"));
    }

    if (urlString.endsWith("/nodejs/server/restart") && method === "POST") {
      return jsonResponse({ status: "success" });
    }

    if (urlString.startsWith("https://api.yookpay.com/healthz")) {
      return jsonResponse({ status: "ok" });
    }
    if (
      urlString.startsWith("https://yookpay.com/") ||
      urlString.startsWith("https://docs.yookpay.com/")
    ) {
      return new Response("<!doctype html>", { status: 200 });
    }

    throw new Error(`Unexpected request: ${method} ${urlString}`);
  };

  return { fetchImpl, calls };
}

test("requires a Hostinger token before making network requests", async () => {
  let fetchCalls = 0;

  await assert.rejects(
    runHostingerRelease({
      env: { ...env, HOSTINGER_API_TOKEN: "" },
      fetchImpl: async () => {
        fetchCalls += 1;
        return jsonResponse({});
      },
    }),
    /Missing HOSTINGER_API_TOKEN/,
  );

  assert.equal(fetchCalls, 0);
});

test("starts one build, restarts both apps, and checks public routes", async () => {
  const { fetchImpl, calls } = createMockFetch();
  const messages = [];

  const result = await runHostingerRelease({
    env,
    fetchImpl,
    sleep: async () => {},
    now: () => 0,
    log: (message) => messages.push(message),
  });

  assert.equal(result.status, "completed");
  assert.equal(result.deployedCommit, commit);

  const buildCalls = calls.filter(
    (call) => call.method === "POST" && call.url.endsWith("/nodejs/builds"),
  );
  assert.equal(buildCalls.length, 1);
  assert.match(buildCalls[0].url, /api\.yookpay\.com/);

  const autoDeployUpdate = calls.find(
    (call) =>
      call.method === "PUT" &&
      call.url.endsWith("/api.yookpay.com/git/auto-deployments/settings"),
  );
  assert.ok(autoDeployUpdate);
  assert.deepEqual(JSON.parse(autoDeployUpdate.body), {
    installation_uuid: "01a19bbf-e43f-72a2-8001-24099c495aa3",
    owner: "Apashash",
    repository: "Yookpay",
    branch: "main",
    directory: "",
    is_enabled: false,
  });

  const restartCalls = calls.filter(
    (call) => call.method === "POST" && call.url.endsWith("/nodejs/server/restart"),
  );
  assert.equal(restartCalls.length, 2);
  assert.ok(messages.some((message) => message.includes("health checks passed")));
});

test("refuses to build while another Hostinger build is active", async () => {
  const { fetchImpl, calls } = createMockFetch({ activeBuild: true });

  await assert.rejects(
    runHostingerRelease({ env, fetchImpl, sleep: async () => {}, now: () => 0, log: () => {} }),
    /already active/,
  );

  assert.equal(
    calls.filter((call) => call.method === "POST" && call.url.endsWith("/nodejs/builds")).length,
    0,
  );
});

test("refuses to run while Hostinger automatic deployments remain enabled", async () => {
  const { fetchImpl, calls } = createMockFetch({ autoDeployEnabled: true });

  await assert.rejects(
    runHostingerRelease({ env, fetchImpl, sleep: async () => {}, now: () => 0, log: () => {} }),
    /Disable Hostinger auto-deployment/,
  );

  assert.equal(
    calls.filter((call) => call.method === "POST" && call.url.endsWith("/nodejs/builds")).length,
    0,
  );
});

test("skips an outdated push when main has already advanced", async () => {
  const { fetchImpl, calls } = createMockFetch();
  const fetchWithNewerMain = async (url, options) => {
    if (String(url).endsWith("/repos/Apashash/Yookpay/commits/main")) {
      return jsonResponse({ sha: "b".repeat(40) });
    }
    return fetchImpl(url, options);
  };

  const result = await runHostingerRelease({
    env,
    fetchImpl: fetchWithNewerMain,
    sleep: async () => {},
    now: () => 0,
    log: () => {},
  });

  assert.equal(result.status, "skipped");
  assert.equal(calls.length, 0);
});
