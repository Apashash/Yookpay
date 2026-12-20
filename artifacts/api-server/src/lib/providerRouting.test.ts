import assert from "node:assert/strict";
import test from "node:test";
import { resolveProviderPreference, shouldUseAfribapayCatalogRoute } from "./providerPreference";

test("account-specific provider overrides the shared default", () => {
  assert.equal(resolveProviderPreference("MAVIANCE", "PIXPAY", "PAWAPAY"), "MAVIANCE");
});

test("an account without a provider override inherits the shared default", () => {
  assert.equal(resolveProviderPreference(null, "PAWAPAY", "PIXPAY"), "PAWAPAY");
});

test("routes without a stored default use the environment fallback", () => {
  assert.equal(resolveProviderPreference(null, null, "MAVIANCE"), "MAVIANCE");
});

test("live Afribapay routes default to Afribapay unless an explicit route choice overrides them", () => {
  assert.equal(shouldUseAfribapayCatalogRoute(null, null, true), true);
  assert.equal(shouldUseAfribapayCatalogRoute("MAVIANCE", null, true), false);
  assert.equal(shouldUseAfribapayCatalogRoute("MAVIANCE", "AFRIBAPAY", true), true);
  assert.equal(shouldUseAfribapayCatalogRoute("AFRIBAPAY", "PIXPAY", true), false);
  assert.equal(shouldUseAfribapayCatalogRoute(null, null, false), false);
});
