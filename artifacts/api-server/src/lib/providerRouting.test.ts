import assert from "node:assert/strict";
import test from "node:test";
import { resolveProviderPreference } from "./providerPreference";

test("account-specific provider overrides the shared default", () => {
  assert.equal(resolveProviderPreference("MAVIANCE", "PIXPAY", "PAWAPAY"), "MAVIANCE");
});

test("an account without a provider override inherits the shared default", () => {
  assert.equal(resolveProviderPreference(null, "PAWAPAY", "PIXPAY"), "PAWAPAY");
});

test("routes without a stored default use the environment fallback", () => {
  assert.equal(resolveProviderPreference(null, null, "MAVIANCE"), "MAVIANCE");
});
