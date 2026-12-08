import assert from "node:assert/strict";
import test from "node:test";
import { shouldRedirectToMaintenance } from "./maintenance-navigation";

test("keeps the public landing page open during maintenance", () => {
  assert.equal(shouldRedirectToMaintenance("/"), false);
});

test("keeps login and registration open for initial session checks", () => {
  assert.equal(shouldRedirectToMaintenance("/login", "https://api.yookpay.com/api/auth/me"), false);
  assert.equal(shouldRedirectToMaintenance("/register", "/api/auth/session/migrate"), false);
});

test("redirects to maintenance after a rejected login or registration submission", () => {
  assert.equal(shouldRedirectToMaintenance("/login", "https://api.yookpay.com/api/auth/login"), true);
  assert.equal(shouldRedirectToMaintenance("/register", "/api/auth/register"), true);
});

test("continues redirecting protected and checkout routes during maintenance", () => {
  assert.equal(shouldRedirectToMaintenance("/dashboard"), true);
  assert.equal(shouldRedirectToMaintenance("/pay/example-token"), true);
});
