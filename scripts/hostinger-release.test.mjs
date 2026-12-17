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

function buildDetails(state, hash = commit, uuid = "build-123") {
  return {
    uuid,
    state,
    created_at: "2026-12-09T11:00:00.000Z",
    options: {
      source_options: { commit: hash ? { hash } : null },
    },
  };
}

function createMockFetch({
  activeBuild = false,
  autoDeployEnabled = false,
  completedCommits = {},
} = {}) {
  const calls = [];
  const buildPolls = new Map();
  const currentAutoDeployEnabled = {
    "yookpay.com": autoDeployEnabled,
    "api.yookpay.com": autoDeployEnabled,
  };
  const buildDomains = [];

  function domainFromUrl(urlString) {
    return ["yookpay.com", "api.yookpay.com"].find((domain) =>
      urlString.includes(`/${domain}/`),
    );
  }

  const fetchImpl = async (url, options = {}) => {
    const urlString = String(url);
    const method = options.method ?? "GET";
    const domain = domainFromUrl(urlString);
    calls.push({ url: urlString, method, body: options.body });

    if (urlString.endsWith("/repos/Apashash/Yookpay/commits/main")) {
      return jsonResponse({ sha: commit });
    }

    if (
      urlString.includes("/git/auto-deployments/settings") &&
      method === "GET"
    ) {
      return jsonResponse({ is_enabled: currentAutoDeployEnabled[domain] });
    }

    if (
      urlString.includes("/git/auto-deployments/settings") &&
      method === "PUT"
    ) {
      currentAutoDeployEnabled[domain] = JSON.parse(options.body).is_enabled;
      return new Response(null, { status: 200 });
    }

    if (urlString.includes("/nodejs/builds?")) {
      const data = [];
      if (activeBuild && domain === "api.yookpay.com") {
        data.push({ uuid: "active-build", state: "running" });
      } else if (completedCommits[domain]) {
        data.push(buildDetails("completed", completedCommits[domain], `${domain}-build`));
      }
      return jsonResponse({ data });
    }

    if (urlString.endsWith("/nodejs/builds") && method === "POST") {
      buildDomains.push(domain);
      currentAutoDeployEnabled[domain] = true;
      return jsonResponse({ uuid: `${domain}-build-123`, state: "pending" });
    }

    if (urlString.endsWith(`/nodejs/builds/${domain}-build-123`)) {
      const polls = (buildPolls.get(domain) ?? 0) + 1;
      buildPolls.set(domain, polls);
      return jsonResponse(
        buildDetails(polls === 1 ? "running" : "completed", commit, `${domain}-build-123`),
      );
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

  return { fetchImpl, calls, buildDomains };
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

test("builds both sites, restarts both apps, and checks public routes", async () => {
  const { fetchImpl, calls, buildDomains } = createMockFetch();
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
  assert.equal(buildCalls.length, 2);
  assert.deepEqual(buildDomains, ["yookpay.com", "api.yookpay.com"]);

  const autoDeployUpdates = calls.filter(
    (call) => call.method === "PUT" && call.url.endsWith("/git/auto-deployments/settings"),
  );
  assert.equal(autoDeployUpdates.length, 2);
  assert.deepEqual(
    autoDeployUpdates.map((call) =>
      call.url.includes("/api.yookpay.com/")
        ? "api.yookpay.com"
        : "yookpay.com",
    ).sort(),
    ["api.yookpay.com", "yookpay.com"],
  );
  for (const autoDeployUpdate of autoDeployUpdates) {
    assert.deepEqual(JSON.parse(autoDeployUpdate.body), {
    installation_uuid: "01a19bbf-e43f-72a2-8001-24099c495aa3",
    owner: "Apashash",
    repository: "Yookpay",
    branch: "main",
    directory: "",
    is_enabled: false,
    });
  }

  const restartCalls = calls.filter(
    (call) => call.method === "POST" && call.url.endsWith("/nodejs/server/restart"),
  );
  assert.equal(restartCalls.length, 2);
  assert.ok(messages.some((message) => message.includes("health checks passed")));
});

test("reuses a current API build while rebuilding a stale website", async () => {
  const { fetchImpl, buildDomains } = createMockFetch({
    completedCommits: { "api.yookpay.com": commit },
  });

  const result = await runHostingerRelease({
    env,
    fetchImpl,
    sleep: async () => {},
    now: () => 0,
    log: () => {},
  });

  assert.equal(result.status, "completed");
  assert.deepEqual(buildDomains, ["yookpay.com"]);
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

test("disables enabled Hostinger automatic deployments before the build", async () => {
  const { fetchImpl, calls } = createMockFetch({ autoDeployEnabled: true });

  const result = await runHostingerRelease({
    env,
    fetchImpl,
    sleep: async () => {},
    now: () => 0,
    log: () => {},
  });
  assert.equal(result.status, "completed");

  const firstBuildIndex = calls.findIndex(
    (call) => call.method === "POST" && call.url.endsWith("/nodejs/builds"),
  );
  const siteAutoDeployIndex = calls.findIndex(
    (call) =>
      call.method === "PUT" &&
      call.url.endsWith("/yookpay.com/git/auto-deployments/settings"),
  );
  const apiAutoDeployIndex = calls.findIndex(
    (call) =>
      call.method === "PUT" &&
      call.url.endsWith("/api.yookpay.com/git/auto-deployments/settings"),
  );

  assert.ok(siteAutoDeployIndex >= 0);
  assert.ok(apiAutoDeployIndex >= 0);
  assert.ok(siteAutoDeployIndex < firstBuildIndex);
  assert.ok(apiAutoDeployIndex < firstBuildIndex);
  assert.deepEqual(
    JSON.parse(calls[siteAutoDeployIndex].body),
    {
      installation_uuid: "01a19bbf-e43f-72a2-8001-24099c495aa3",
      owner: "Apashash",
      repository: "Yookpay",
      branch: "main",
      directory: "",
      is_enabled: false,
    },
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
