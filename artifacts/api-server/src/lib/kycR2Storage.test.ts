import assert from "node:assert/strict";
import test from "node:test";
import {
  buildKycR2ObjectKey,
  fromKycR2StorageReference,
  parseLegacyKycDataUrl,
  toKycR2StorageReference,
} from "./kycR2Storage";

test("R2 object keys name document type without copying the submitted filename", () => {
  const key = buildKycR2ObjectKey("ID_FRONT", "image/jpeg");
  assert.match(key, /^kyc\/id-front\/id-front-[0-9a-f-]{36}\.jpg$/);
  assert.equal(key.includes("customer-name"), false);
  assert.equal(fromKycR2StorageReference(toKycR2StorageReference(key)), key);

  const signatureKey = buildKycR2ObjectKey("KYB_SIGNATURE", "image/png");
  assert.match(signatureKey, /^kyb\/signature\/signature-[0-9a-f-]{36}\.png$/);

  const wordKey = buildKycR2ObjectKey(
    "KYB_DECLARATION",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
  assert.match(wordKey, /^kyb\/declaration\/declaration-[0-9a-f-]{36}\.docx$/);
  assert.equal(fromKycR2StorageReference(toKycR2StorageReference(wordKey)), wordKey);

  const creationCertificateKey = buildKycR2ObjectKey("KYB_CREATION_CERTIFICATE", "application/pdf");
  assert.match(
    creationCertificateKey,
    /^kyb\/creation-certificate\/creation-certificate-[0-9a-f-]{36}\.pdf$/,
  );
  assert.equal(
    fromKycR2StorageReference(toKycR2StorageReference(creationCertificateKey)),
    creationCertificateKey,
  );
});

test("R2 references reject arbitrary or traversal-like object keys", () => {
  assert.equal(fromKycR2StorageReference("r2://../../private.pdf"), null);
  assert.throws(() => toKycR2StorageReference("kyc/../../private.pdf"));
});

test("legacy KYC data URLs remain readable during the new-upload-only rollout", () => {
  const bytes = Buffer.from("%PDF-1.7");
  const legacy = parseLegacyKycDataUrl(`data:application/pdf;base64,${bytes.toString("base64")}`);
  assert.equal(legacy?.mimeType, "application/pdf");
  assert.deepEqual(legacy?.bytes, bytes);
  assert.equal(parseLegacyKycDataUrl("https://example.invalid/document.pdf"), null);
});
