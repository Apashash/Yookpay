import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getWebhookSigningSecretForMerchant,
  isPublicWebhookAddress,
  isSafeWebhookTarget,
} from "./secureWebhookTarget";

test("derives stable, separate webhook secrets for each merchant and version", () => {
  const oldWebhookSecret = process.env.WEBHOOK_SIGNING_SECRET;
  const oldSessionSecret = process.env.SESSION_SECRET;
  process.env.WEBHOOK_SIGNING_SECRET = "test-only-master-secret-with-more-than-32-characters";
  delete process.env.SESSION_SECRET;

  try {
    const first = getWebhookSigningSecretForMerchant(12, 1);
    assert.equal(first, getWebhookSigningSecretForMerchant(12, 1));
    assert.notEqual(first, getWebhookSigningSecretForMerchant(13, 1));
    assert.notEqual(first, getWebhookSigningSecretForMerchant(12, 2));
    assert.equal(
      getWebhookSigningSecretForMerchant(12, 0),
      process.env.WEBHOOK_SIGNING_SECRET,
    );
  } finally {
    if (oldWebhookSecret === undefined) delete process.env.WEBHOOK_SIGNING_SECRET;
    else process.env.WEBHOOK_SIGNING_SECRET = oldWebhookSecret;
    if (oldSessionSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = oldSessionSecret;
  }
});

test("rejects loopback, private, link-local and reserved webhook addresses", () => {
  for (const address of [
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.1.2",
    "169.254.169.254",
    "224.0.0.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "2001:db8::1",
  ]) {
    assert.equal(isPublicWebhookAddress(address), false, address);
  }
});

test("accepts globally routable IPv4 and IPv6 webhook addresses", () => {
  assert.equal(isPublicWebhookAddress("1.1.1.1"), true);
  assert.equal(isPublicWebhookAddress("2606:4700:4700::1111"), true);
});

test("rejects unsafe webhook URL schemes, credentials, and internal targets", async () => {
  assert.equal(await isSafeWebhookTarget("http://example.com/hook"), false);
  assert.equal(await isSafeWebhookTarget("https://user:pass@example.com/hook"), false);
  assert.equal(await isSafeWebhookTarget("https://127.0.0.1/hook"), false);
  assert.equal(await isSafeWebhookTarget("https://localhost/hook"), false);
});
