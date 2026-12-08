import assert from "node:assert/strict";
import test from "node:test";
import { isMaintenanceAdminUser, isMaintenanceExemptPath } from "./maintenance";

test("allows active administrators through maintenance without requiring MFA enrollment", () => {
  assert.equal(isMaintenanceAdminUser({ role: "ADMIN", status: "ACTIVE" }), true);
  assert.equal(isMaintenanceAdminUser({ role: "USER", status: "ACTIVE" }), false);
  assert.equal(isMaintenanceAdminUser({ role: "ADMIN", status: "BANNED" }), false);
  assert.equal(isMaintenanceAdminUser(undefined), false);
});

test("allows the signed-token administrator MFA setup route during maintenance", () => {
  assert.equal(isMaintenanceExemptPath("/auth/admin-mfa/enable"), true);
  assert.equal(isMaintenanceExemptPath("/auth/admin-mfa/disable"), false);
});

test("keeps the landing page support links public but still blocks checkout APIs", () => {
  assert.equal(isMaintenanceExemptPath("/support-links"), true);
  assert.equal(isMaintenanceExemptPath("/payment-links/public/example-token/pay"), false);
});
