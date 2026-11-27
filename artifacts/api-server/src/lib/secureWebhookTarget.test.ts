import assert from "node:assert/strict";
import { test } from "node:test";
import { isPublicWebhookAddress } from "./secureWebhookTarget";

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
