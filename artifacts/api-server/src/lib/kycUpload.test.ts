import test from "node:test";
import assert from "node:assert/strict";
import {
  KYC_UPLOAD_MIME_TYPES,
  sanitizeKycFileName,
  validateKycUpload,
} from "./kycUpload";

const allowed = Object.values(KYC_UPLOAD_MIME_TYPES);

test("validates file bytes against the declared MIME type", () => {
  const pdf = Buffer.from("%PDF-1.7\nsample");
  const dataUrl = `data:application/pdf;base64,${pdf.toString("base64")}`;
  assert.equal(
    validateKycUpload("../proof.pdf", dataUrl, allowed, 1024)?.mimeType,
    "application/pdf",
  );
  assert.equal(
    validateKycUpload("spoofed.pdf", "data:application/pdf;base64,PHNjcmlwdD4=", allowed, 1024),
    null,
  );
});

test("accepts valid supported files when mobile browsers report a generic MIME type", () => {
  const pdf = Buffer.from("%PDF-1.7\nsample");
  const encoded = pdf.toString("base64");

  assert.equal(
    validateKycUpload("declaration.pdf", `data:application/octet-stream;base64,${encoded}`, allowed, 1024)?.mimeType,
    "application/pdf",
  );
  assert.equal(
    validateKycUpload("declaration.pdf", `data:;base64,${encoded}`, allowed, 1024)?.mimeType,
    "application/pdf",
  );
  assert.equal(
    validateKycUpload("declaration.pdf", `data:application/x-pdf;base64,${encoded}`, allowed, 1024)?.mimeType,
    "application/pdf",
  );
  assert.equal(
    validateKycUpload("fake.pdf", "data:application/octet-stream;base64,PHNjcmlwdD4=", allowed, 1024),
    null,
  );
});

test("rejects disallowed formats and files over the server limit", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
  const dataUrl = `data:image/png;base64,${png.toString("base64")}`;
  assert.equal(validateKycUpload("x.png", dataUrl, ["application/pdf"], 100), null);
  assert.equal(validateKycUpload("x.png", dataUrl, allowed, 8), null);
});

test("removes path traversal and control characters from uploaded names", () => {
  assert.equal(sanitizeKycFileName("../../private/\u0000a.pdf"), "a.pdf");
});
