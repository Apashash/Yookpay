import assert from "node:assert/strict";
import test from "node:test";
import {
  areAllRequiredDocumentsRejected,
  hasRequiredDocumentTypes,
  missingRequiredDocumentTypes,
  shouldPreserveApprovedKybStatus,
} from "./kycReview";

const REQUIRED_KYC_TYPES = ["ID_FRONT", "ID_BACK", "SELFIE"] as const;

test("required document completeness depends on the uploaded document types", () => {
  assert.equal(
    hasRequiredDocumentTypes(
      REQUIRED_KYC_TYPES.map((type) => ({ type, status: "PENDING" })),
      REQUIRED_KYC_TYPES,
    ),
    true,
  );
  assert.equal(
    hasRequiredDocumentTypes(
      [{ type: "ID_FRONT" }, { type: "SELFIE" }],
      REQUIRED_KYC_TYPES,
    ),
    false,
  );
  assert.deepEqual(
    missingRequiredDocumentTypes([{ type: "ID_FRONT" }, { type: "SELFIE" }], REQUIRED_KYC_TYPES),
    ["ID_BACK"],
  );
});

test("a profile is auto-rejected only when every required document is rejected", () => {
  assert.equal(
    areAllRequiredDocumentsRejected(
      REQUIRED_KYC_TYPES.map((type) => ({ type, status: "REJECTED" })),
      REQUIRED_KYC_TYPES,
    ),
    true,
  );
  assert.equal(
    areAllRequiredDocumentsRejected(
      [
        { type: "ID_FRONT", status: "REJECTED" },
        { type: "ID_BACK", status: "VERIFIED" },
        { type: "SELFIE", status: "REJECTED" },
      ],
      REQUIRED_KYC_TYPES,
    ),
    false,
  );
  assert.equal(
    areAllRequiredDocumentsRejected(
      [{ type: "ID_FRONT", status: "REJECTED" }],
      REQUIRED_KYC_TYPES,
    ),
    false,
  );
});

test("the supplemental company certificate does not revoke an approved KYB profile", () => {
  assert.equal(shouldPreserveApprovedKybStatus("KYB_CREATION_CERTIFICATE", "APPROVED"), true);
  assert.equal(shouldPreserveApprovedKybStatus("KYB_CREATION_CERTIFICATE", "VERIFIED"), true);
  assert.equal(shouldPreserveApprovedKybStatus("KYB_CREATION_CERTIFICATE", "PENDING"), false);
  assert.equal(shouldPreserveApprovedKybStatus("KYB_RCCM", "APPROVED"), false);
});
