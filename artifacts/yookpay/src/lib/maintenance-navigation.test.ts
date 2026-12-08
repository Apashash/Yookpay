import assert from "node:assert/strict";
import test from "node:test";
import {
  shouldRedirectToMaintenance,
  shouldShowMaintenancePage,
} from "./maintenance-navigation";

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

test("keeps the public landing and auth forms open across their domains", () => {
  assert.equal(shouldShowMaintenancePage("public", "/", null, false), false);
  assert.equal(shouldShowMaintenancePage("public", "/docs", null, false), false);
  assert.equal(shouldShowMaintenancePage("user", "/", null, false), false);
  assert.equal(shouldShowMaintenancePage("user", "/login", null, false), false);
  assert.equal(shouldShowMaintenancePage("user", "/register", null, false), false);
});

test("blocks user pages but allows admins on the admin portal", () => {
  assert.equal(shouldShowMaintenancePage("user", "/dashboard", "USER", false), true);
  assert.equal(shouldShowMaintenancePage("admin", "/admin", null, false), true);
  assert.equal(shouldShowMaintenancePage("admin", "/admin", "ADMIN", false), false);
  assert.equal(shouldShowMaintenancePage("admin", "/login", null, false), false);
});

test("blocks hosted payment pages even when the visitor is an admin", () => {
  assert.equal(shouldShowMaintenancePage("pay", "/pay/example-token", null, false), true);
  assert.equal(shouldShowMaintenancePage("pay", "/pay/example-token", "ADMIN", false), true);
  assert.equal(shouldShowMaintenancePage("public", "/pay/example-token", null, true), false);
});

test("lets host routing redirect paths to their correct subdomain", () => {
  assert.equal(shouldShowMaintenancePage("user", "/admin", null, true), false);
  assert.equal(shouldShowMaintenancePage("admin", "/dashboard", null, true), false);
  assert.equal(shouldShowMaintenancePage("pay", "/login", null, true), false);
});
