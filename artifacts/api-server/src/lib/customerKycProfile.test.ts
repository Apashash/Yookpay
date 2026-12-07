import assert from "node:assert/strict";
import { test } from "node:test";
import { projectCustomerKycProfile } from "./customerKycProfile";

test("customer KYC profile excludes internal admin notes and KYB override reasons", () => {
  const profile = projectCustomerKycProfile({
    user_id: 42,
    kyc_status: "APPROVED",
    kyb_status: "APPROVED",
    admin_notes: "Dérogation KYB — motif interne",
    adminNotes: "Internal review note",
  });

  assert.equal(profile.userId, 42);
  assert.equal(profile.kybStatus, "APPROVED");
  assert.equal("admin_notes" in profile, false);
  assert.equal("adminNotes" in profile, false);
});
