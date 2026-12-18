import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const HOSTINGER_BASE_URL = "https://developers.hostinger.com/api/hosting/v1";
const GITHUB_API_URL = "https://api.github.com";
const HOSTINGER_USERNAME = "u589323141";
const REPOSITORY_OWNER = "Apashash";
const REPOSITORY_NAME = "Yookpay";
const INSTALLATION_UUID = "01a19bbf-e43f-72a2-8001-24099c495aa3";
const APP_DOMAINS = ["yookpay.com", "api.yookpay.com"];
const PUBLIC_PROBES = [
  { url: "https://yookpay.com/", expectJsonStatus: false },
  { url: "https://docs.yookpay.com/", expectJsonStatus: false },
  { url: "https://api.yookpay.com/healthz", expectJsonStatus: true },
];
const BUILD_TIMEOUT_MS = 15 * 60 * 1000;
const BUILD_POLL_INTERVAL_MS = 5_000;
const HEALTH_TIMEOUT_MS = 5 * 60 * 1000;
const HEALTH_POLL_INTERVAL_MS = 5_000;

function getBuildCommit(build) {
  const commit = build?.options?.source_options?.commit;
  if (typeof commit === "string") return commit;
  return typeof commit?.hash === "string" ? commit.hash : null;
}

function encodePathSegment(value) {
  return encodeURIComponent(value);
}

function accountWebsitePath(domain) {
  return `/accounts/${encodePathSegment(HOSTINGER_USERNAME)}/websites/${encodePathSegment(domain)}`;
}

async function parseResponse(response, label) {
  const body = await response.text();
  let payload = null;

  if (body) {
    try {
      payload = JSON.parse(body);
    } catch {
      throw new Error(`${label} returned a non-JSON response (HTTP ${response.status}).`);
    }
  }

  if (!response.ok) {
    throw new Error(`${label} failed with HTTP ${response.status}.`);
  }

  return payload;
}

async function hostingerRequest(fetchImpl, token, path, { method = "GET", body } = {}) {
  const response = await fetchImpl(`${HOSTINGER_BASE_URL}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  return parseResponse(response, `Hostinger ${method} ${path}`);
}

async function githubRequest(fetchImpl, token, path) {
  const response = await fetchImpl(`${GITHUB_API_URL}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });

  return parseResponse(response, `GitHub GET ${path}`);
}

function validateWorkflowContext(env) {
  const hostingerToken = env.HOSTINGER_API_TOKEN?.trim();
  const githubToken = env.GITHUB_TOKEN?.trim();
  const expectedCommit = env.GITHUB_SHA?.trim();
  const repository = env.GITHUB_REPOSITORY?.trim().toLowerCase();
  const ref = env.GITHUB_REF?.trim();

  if (!hostingerToken) {
    throw new Error("Missing HOSTINGER_API_TOKEN GitHub Actions secret.");
  }
  if (!githubToken) {
    throw new Error("GitHub did not provide GITHUB_TOKEN.");
  }
  if (!/^[a-f0-9]{40}$/i.test(expectedCommit ?? "")) {
    throw new Error("GITHUB_SHA must be a full commit hash.");
  }
  if (repository && repository !== `${REPOSITORY_OWNER}/${REPOSITORY_NAME}`.toLowerCase()) {
    throw new Error("This workflow is configured for a different GitHub repository.");
  }
  if (ref && ref !== "refs/heads/main") {
    throw new Error("Production deployments are allowed only from the main branch.");
  }

  return { hostingerToken, githubToken, expectedCommit: expectedCommit.toLowerCase() };
}

async function getAutoDeploymentSettings(fetchImpl, token, domain) {
  return hostingerRequest(
    fetchImpl,
    token,
    `${accountWebsitePath(domain)}/git/auto-deployments/settings`,
  );
}

async function disableAutoDeployment(fetchImpl, token, domain) {
  const settingsPath = `${accountWebsitePath(domain)}/git/auto-deployments/settings`;
  await hostingerRequest(fetchImpl, token, settingsPath, {
    method: "PUT",
    body: {
      installation_uuid: INSTALLATION_UUID,
      owner: REPOSITORY_OWNER,
      repository: REPOSITORY_NAME,
      branch: "main",
      directory: "",
      is_enabled: false,
    },
  });

  const settings = await getAutoDeploymentSettings(
    fetchImpl,
    token,
    domain,
  );
  if (settings?.is_enabled !== false) {
    throw new Error(
      `Hostinger did not keep auto-deployment disabled for ${domain}.`,
    );
  }
}

async function getBuilds(fetchImpl, token, domain) {
  const response = await hostingerRequest(
    fetchImpl,
    token,
    `${accountWebsitePath(domain)}/nodejs/builds?page=1&per_page=10`,
  );

  if (!Array.isArray(response?.data)) {
    throw new Error(`Hostinger did not return a build list for ${domain}.`);
  }

  return [...response.data].sort(
    (left, right) => new Date(right.created_at ?? 0) - new Date(left.created_at ?? 0),
  );
}

function assertNoActiveBuilds(buildsByDomain) {
  const activeBuilds = Object.entries(buildsByDomain).flatMap(([domain, builds]) =>
    builds
      .filter((build) => build.state === "pending" || build.state === "running")
      .map((build) => `${domain} (${build.state})`),
  );

  if (activeBuilds.length > 0) {
    throw new Error(
      `A Hostinger build is already active for ${activeBuilds.join(", ")}. No second build was started.`,
    );
  }
}

async function startBuild(fetchImpl, token, domain) {
  return hostingerRequest(
    fetchImpl,
    token,
    `${accountWebsitePath(domain)}/nodejs/builds`,
    {
      method: "POST",
      body: {
        node_version: 20,
        app_type: "express",
        root_directory: ".",
        output_directory: ".",
        build_script: "build",
        entry_file: "dist/index.cjs",
        package_manager: "pnpm",
        runtime: "node",
        source_type: "git",
        source_options: {
          owner: REPOSITORY_OWNER,
          repository: REPOSITORY_NAME,
          branch: "main",
          installation_uuid: INSTALLATION_UUID,
        },
      },
    },
  );
}

async function waitForBuild(fetchImpl, token, domain, build, { sleep, now, timeoutMs, pollIntervalMs }) {
  if (!build?.uuid) {
    throw new Error("Hostinger did not return a build ID.");
  }

  const deadline = now() + timeoutMs;
  let currentBuild = build;

  while (currentBuild.state === "pending" || currentBuild.state === "running") {
    if (now() >= deadline) {
      throw new Error(`Hostinger build ${build.uuid} did not finish before the timeout.`);
    }

    await sleep(pollIntervalMs);
    currentBuild = await hostingerRequest(
      fetchImpl,
      token,
      `${accountWebsitePath(domain)}/nodejs/builds/${encodePathSegment(build.uuid)}`,
    );
  }

  if (currentBuild.state !== "completed") {
    throw new Error(`Hostinger build ${build.uuid} ended with state "${currentBuild.state}".`);
  }

  return currentBuild;
}

async function restartApplications(fetchImpl, token) {
  await Promise.all(
    APP_DOMAINS.map((domain) =>
      hostingerRequest(
        fetchImpl,
        token,
        `${accountWebsitePath(domain)}/nodejs/server/restart`,
        { method: "POST" },
      ),
    ),
  );
}

async function probePublicSites(fetchImpl) {
  const results = await Promise.all(
    PUBLIC_PROBES.map(async ({ url, expectJsonStatus }) => {
      try {
        const response = await fetchImpl(url, { redirect: "follow" });
        if (!response.ok) return { url, ok: false };
        if (!expectJsonStatus) return { url, ok: true };

        const body = await response.json();
        return { url, ok: body?.status === "ok" };
      } catch {
        return { url, ok: false };
      }
    }),
  );

  return results;
}

async function waitForPublicSites(fetchImpl, { sleep, now, timeoutMs, pollIntervalMs }) {
  const deadline = now() + timeoutMs;
  let results = await probePublicSites(fetchImpl);

  while (results.some((result) => !result.ok) && now() < deadline) {
    await sleep(pollIntervalMs);
    results = await probePublicSites(fetchImpl);
  }

  const failedUrls = results.filter((result) => !result.ok).map((result) => result.url);
  if (failedUrls.length > 0) {
    throw new Error(`Public health checks failed: ${failedUrls.join(", ")}.`);
  }
}

export async function runHostingerRelease({
  env = process.env,
  fetchImpl = globalThis.fetch,
  sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  now = Date.now,
  log = (message) => console.log(message),
  buildTimeoutMs = BUILD_TIMEOUT_MS,
  buildPollIntervalMs = BUILD_POLL_INTERVAL_MS,
  healthTimeoutMs = HEALTH_TIMEOUT_MS,
  healthPollIntervalMs = HEALTH_POLL_INTERVAL_MS,
} = {}) {
  const { hostingerToken, githubToken, expectedCommit } = validateWorkflowContext(env);
  const currentMain = await githubRequest(
    fetchImpl,
    githubToken,
    `/repos/${REPOSITORY_OWNER}/${REPOSITORY_NAME}/commits/main`,
  );
  const currentMainSha = currentMain?.sha?.toLowerCase();

  if (!/^[a-f0-9]{40}$/.test(currentMainSha ?? "")) {
    throw new Error("GitHub did not return the current main commit.");
  }
  if (currentMainSha !== expectedCommit) {
    log(
      `Skipping stale workflow commit ${expectedCommit}; main has advanced to ${currentMainSha}.`,
    );
    return { status: "skipped", reason: "main advanced", commit: currentMainSha };
  }

  const settings = await Promise.all(
    APP_DOMAINS.map((domain) => getAutoDeploymentSettings(fetchImpl, hostingerToken, domain)),
  );
  const enabledDomains = settings
    .map((setting, index) => ({ domain: APP_DOMAINS[index], enabled: setting?.is_enabled }))
    .filter((setting) => setting.enabled === true)
    .map((setting) => setting.domain);

  for (const domain of enabledDomains) {
    log(`Disabling Hostinger auto-deployment for ${domain} before the build.`);
    await disableAutoDeployment(fetchImpl, hostingerToken, domain);
  }

  const buildLists = await Promise.all(
    APP_DOMAINS.map((domain) => getBuilds(fetchImpl, hostingerToken, domain)),
  );
  const buildsByDomain = Object.fromEntries(
    APP_DOMAINS.map((domain, index) => [domain, buildLists[index]]),
  );
  assertNoActiveBuilds(buildsByDomain);

  const completedBuilds = {};

  for (const [index, domain] of APP_DOMAINS.entries()) {
    const latestBuild = buildLists[index][0];
    if (
      latestBuild?.state === "completed" &&
      getBuildCommit(latestBuild) === expectedCommit
    ) {
      log(`${domain} already has a completed build for ${expectedCommit}; avoiding a duplicate.`);
      completedBuilds[domain] = latestBuild;
      continue;
    }

    log(`Starting the production build for ${domain} at ${expectedCommit}.`);
    const startedBuild = await startBuild(fetchImpl, hostingerToken, domain);
    completedBuilds[domain] = await waitForBuild(
      fetchImpl,
      hostingerToken,
      domain,
      startedBuild,
      {
        sleep,
        now,
        timeoutMs: buildTimeoutMs,
        pollIntervalMs: buildPollIntervalMs,
      },
    );
  }

  log("Disabling Hostinger Git auto-deployment after each build.");
  await Promise.all(
    APP_DOMAINS.map((domain) => disableAutoDeployment(fetchImpl, hostingerToken, domain)),
  );

  log("Restarting both Node.js applications.");
  await restartApplications(fetchImpl, hostingerToken);
  await waitForPublicSites(fetchImpl, {
    sleep,
    now,
    timeoutMs: healthTimeoutMs,
    pollIntervalMs: healthPollIntervalMs,
  });
  log("Both applications restarted and all public health checks passed.");

  return {
    status: "completed",
    buildUuids: Object.fromEntries(
      Object.entries(completedBuilds).map(([domain, build]) => [domain, build.uuid]),
    ),
    expectedCommit,
    deployedCommit: expectedCommit,
    deployedCommits: Object.fromEntries(
      Object.entries(completedBuilds).map(([domain, build]) => [domain, getBuildCommit(build)]),
    ),
  };
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectExecution) {
  runHostingerRelease().catch((error) => {
    console.error(`Hostinger release failed: ${error.message}`);
    process.exitCode = 1;
  });
}
