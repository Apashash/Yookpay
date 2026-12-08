import assert from "node:assert/strict";
import test from "node:test";
import { shouldRedirectToMaintenance } from "./maintenance-navigation";

test("keeps the public landing page open during maintenance", () => {
  assert.equal(shouldRedirectToMaintenance("/"), false);
});

test("continues redirecting non-landing routes during maintenance", () => {
  assert.equal(shouldRedirectToMaintenance("/dashboard"), true);
  assert.equal(shouldRedirectToMaintenance("/pay/example-token"), true);
});
