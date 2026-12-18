import test from "node:test";
import assert from "node:assert/strict";
import {
  KYC_UPLOAD_MIME_TYPES,
  sanitizeKycFileName,
  validateKycUpload,
} from "./kycUpload";

const allowed = Object.values(KYC_UPLOAD_MIME_TYPES);

function zipCrc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeStoredZip(files: Array<[string, string]>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let localOffset = 0;

  for (const [name, text] of files) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(text);
    const checksum = zipCrc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBytes, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(localOffset, 42);
    centralParts.push(central, nameBytes);
    localOffset += local.length + nameBytes.length + data.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function officeOpenXmlFiles(contentType: string, entryName: string, documentXml: string) {
  return [
    ["[Content_Types].xml", `<Types><Override PartName="/${entryName}" ContentType="${contentType}"/></Types>`],
    [entryName, documentXml],
  ] as Array<[string, string]>;
}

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

test("accepts valid macro-free Word, Excel, and PowerPoint documents", () => {
  const formats = [
    {
      fileName: "declaration.docx",
      mimeType: KYC_UPLOAD_MIME_TYPES.docx,
      files: officeOpenXmlFiles(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
        "word/document.xml",
        "<w:document><w:body/></w:document>",
      ),
    },
    {
      fileName: "registre.xlsx",
      mimeType: KYC_UPLOAD_MIME_TYPES.xlsx,
      files: officeOpenXmlFiles(
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",
        "xl/workbook.xml",
        "<workbook><sheets/></workbook>",
      ),
    },
    {
      fileName: "presentation.pptx",
      mimeType: KYC_UPLOAD_MIME_TYPES.pptx,
      files: officeOpenXmlFiles(
        "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml",
        "ppt/presentation.xml",
        "<p:presentation><p:sldIdLst/></p:presentation>",
      ),
    },
  ];

  for (const format of formats) {
    const zip = makeStoredZip(format.files);
    const result = validateKycUpload(
      format.fileName,
      `data:${format.mimeType};base64,${zip.toString("base64")}`,
      allowed,
      1024 * 1024,
    );
    assert.equal(result?.mimeType, format.mimeType);
  }
});

test("accepts OpenDocument, RTF, and plain text business records", () => {
  const odt = makeStoredZip([
    ["mimetype", "application/vnd.oasis.opendocument.text"],
    ["content.xml", "<office:document-content><office:body/></office:document-content>"],
    ["META-INF/manifest.xml", "<manifest/>"],
  ]);
  assert.equal(
    validateKycUpload(
      "statuts.odt",
      `data:application/vnd.oasis.opendocument.text;base64,${odt.toString("base64")}`,
      allowed,
      1024 * 1024,
    )?.mimeType,
    KYC_UPLOAD_MIME_TYPES.odt,
  );

  const rtf = Buffer.from("{\\rtf1\\ansi Document signé}");
  assert.equal(
    validateKycUpload("contrat.rtf", `data:application/rtf;base64,${rtf.toString("base64")}`, allowed, 1024)?.mimeType,
    KYC_UPLOAD_MIME_TYPES.rtf,
  );
  const text = Buffer.from("Déclaration de l’entreprise\n");
  assert.equal(
    validateKycUpload("note.txt", `data:text/plain;base64,${text.toString("base64")}`, allowed, 1024)?.mimeType,
    KYC_UPLOAD_MIME_TYPES.txt,
  );
});

test("rejects fake office extensions, malformed packages, and macro-enabled content", () => {
  const fakeZip = Buffer.from("not an office package");
  assert.equal(
    validateKycUpload("declaration.docx", `data:application/octet-stream;base64,${fakeZip.toString("base64")}`, allowed, 1024),
    null,
  );

  const macroPackage = makeStoredZip([
    ...officeOpenXmlFiles(
      "application/vnd.ms-word.document.macroEnabled.main+xml",
      "word/document.xml",
      "<w:document><w:body/></w:document>",
    ),
    ["word/vbaProject.bin", "macro"],
  ]);
  assert.equal(
    validateKycUpload("declaration.docx", `data:application/zip;base64,${macroPackage.toString("base64")}`, allowed, 1024),
    null,
  );
  assert.equal(
    validateKycUpload("macro.docm", `data:application/octet-stream;base64,${macroPackage.toString("base64")}`, allowed, 1024),
    null,
  );
});
