import { inflateRawSync } from "node:zlib";

export const KYC_UPLOAD_MIME_TYPES = {
  pdf: "application/pdf",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  odp: "application/vnd.oasis.opendocument.presentation",
  rtf: "application/rtf",
  txt: "text/plain",
  csv: "text/csv",
} as const;

export type KycMimeType = (typeof KYC_UPLOAD_MIME_TYPES)[keyof typeof KYC_UPLOAD_MIME_TYPES];

export type ValidatedKycUpload = {
  fileName: string;
  dataUrl: string;
  mimeType: KycMimeType;
  sizeBytes: number;
};

type ZipEntry = {
  name: string;
  flags: number;
  compressionMethod: number;
  crc32: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
};

const CRC32_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) {
    crc = (crc & 1) ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc >>> 0;
});

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function readZipEntries(buffer: Buffer): Map<string, ZipEntry> | null {
  if (buffer.length < 22) return null;

  const searchStart = Math.max(0, buffer.length - 22 - 0xffff);
  let endRecordOffset = -1;
  for (let offset = buffer.length - 22; offset >= searchStart; offset -= 1) {
    if (buffer.readUInt32LE(offset) !== 0x06054b50) continue;
    const commentLength = buffer.readUInt16LE(offset + 20);
    if (offset + 22 + commentLength === buffer.length) {
      endRecordOffset = offset;
      break;
    }
  }
  if (endRecordOffset < 0) return null;

  const diskNumber = buffer.readUInt16LE(endRecordOffset + 4);
  const directoryDisk = buffer.readUInt16LE(endRecordOffset + 6);
  const entriesOnDisk = buffer.readUInt16LE(endRecordOffset + 8);
  const totalEntries = buffer.readUInt16LE(endRecordOffset + 10);
  const directorySize = buffer.readUInt32LE(endRecordOffset + 12);
  const directoryOffset = buffer.readUInt32LE(endRecordOffset + 16);
  if (
    diskNumber !== 0 ||
    directoryDisk !== 0 ||
    entriesOnDisk !== totalEntries ||
    totalEntries === 0 ||
    totalEntries > 4096 ||
    totalEntries === 0xffff ||
    directorySize === 0xffffffff ||
    directoryOffset === 0xffffffff ||
    directoryOffset + directorySize !== endRecordOffset
  ) {
    return null;
  }

  const entries = new Map<string, ZipEntry>();
  const directoryEnd = directoryOffset + directorySize;
  let cursor = directoryOffset;
  for (let index = 0; index < totalEntries; index += 1) {
    if (cursor + 46 > directoryEnd || buffer.readUInt32LE(cursor) !== 0x02014b50) return null;
    const flags = buffer.readUInt16LE(cursor + 8);
    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    const checksum = buffer.readUInt32LE(cursor + 16);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);
    const next = cursor + 46 + nameLength + extraLength + commentLength;
    if (
      next > directoryEnd ||
      (flags & 1) !== 0 ||
      ![0, 8].includes(compressionMethod) ||
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      localHeaderOffset === 0xffffffff
    ) {
      return null;
    }

    const name = buffer.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8");
    if (
      !name ||
      name.startsWith("/") ||
      name.split("/").includes("..") ||
      entries.has(name)
    ) {
      return null;
    }
    entries.set(name, {
      name,
      flags,
      compressionMethod,
      crc32: checksum,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });
    cursor = next;
  }

  return cursor === directoryEnd ? entries : null;
}

function readZipEntry(buffer: Buffer, entry: ZipEntry, maxOutputBytes = 8 * 1024 * 1024): Buffer | null {
  const offset = entry.localHeaderOffset;
  if (offset + 30 > buffer.length || buffer.readUInt32LE(offset) !== 0x04034b50) return null;
  const localFlags = buffer.readUInt16LE(offset + 6);
  const localMethod = buffer.readUInt16LE(offset + 8);
  const nameLength = buffer.readUInt16LE(offset + 26);
  const extraLength = buffer.readUInt16LE(offset + 28);
  const nameEnd = offset + 30 + nameLength;
  const dataStart = nameEnd + extraLength;
  const dataEnd = dataStart + entry.compressedSize;
  if (
    (localFlags & 1) !== 0 ||
    localMethod !== entry.compressionMethod ||
    nameEnd > buffer.length ||
    dataEnd > buffer.length ||
    buffer.subarray(offset + 30, nameEnd).toString("utf8") !== entry.name ||
    entry.uncompressedSize > maxOutputBytes
  ) {
    return null;
  }

  try {
    const compressed = buffer.subarray(dataStart, dataEnd);
    const uncompressed = entry.compressionMethod === 0
      ? Buffer.from(compressed)
      : inflateRawSync(compressed, { maxOutputLength: maxOutputBytes });
    if (uncompressed.length !== entry.uncompressedSize || crc32(uncompressed) !== entry.crc32) return null;
    return uncompressed;
  } catch {
    return null;
  }
}

const OFFICE_OPEN_XML_FORMATS: Record<string, {
  mimeType: KycMimeType;
  entryName: string;
  contentTypeMarker: string;
  rootMarker: RegExp;
}> = {
  docx: {
    mimeType: KYC_UPLOAD_MIME_TYPES.docx,
    entryName: "word/document.xml",
    contentTypeMarker: "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml",
    rootMarker: /<(?:\w+:)?document(?:\s|>)/,
  },
  xlsx: {
    mimeType: KYC_UPLOAD_MIME_TYPES.xlsx,
    entryName: "xl/workbook.xml",
    contentTypeMarker: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",
    rootMarker: /<(?:\w+:)?workbook(?:\s|>)/,
  },
  pptx: {
    mimeType: KYC_UPLOAD_MIME_TYPES.pptx,
    entryName: "ppt/presentation.xml",
    contentTypeMarker: "application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml",
    rootMarker: /<(?:\w+:)?presentation(?:\s|>)/,
  },
};

const OPEN_DOCUMENT_FORMATS: Record<string, {
  mimeType: KycMimeType;
  packageMimeType: string;
}> = {
  odt: {
    mimeType: KYC_UPLOAD_MIME_TYPES.odt,
    packageMimeType: "application/vnd.oasis.opendocument.text",
  },
  ods: {
    mimeType: KYC_UPLOAD_MIME_TYPES.ods,
    packageMimeType: "application/vnd.oasis.opendocument.spreadsheet",
  },
  odp: {
    mimeType: KYC_UPLOAD_MIME_TYPES.odp,
    packageMimeType: "application/vnd.oasis.opendocument.presentation",
  },
};

function documentExtension(fileName: string): string {
  return fileName.replace(/\\/g, "/").split("/").pop()?.split(".").pop()?.toLowerCase() ?? "";
}

function detectOfficePackageMimeType(buffer: Buffer, fileName: string): KycMimeType | null {
  const extension = documentExtension(fileName);
  if (!OFFICE_OPEN_XML_FORMATS[extension] && !OPEN_DOCUMENT_FORMATS[extension]) return null;
  const entries = readZipEntries(buffer);
  if (!entries) return null;

  if (OFFICE_OPEN_XML_FORMATS[extension]) {
    const format = OFFICE_OPEN_XML_FORMATS[extension];
    const contentTypesEntry = entries.get("[Content_Types].xml");
    const documentEntry = entries.get(format.entryName);
    if (!contentTypesEntry || !documentEntry) return null;
    if ([...entries.keys()].some((name) => /(^|\/)vbaproject\.bin$/i.test(name))) return null;

    const contentTypes = readZipEntry(buffer, contentTypesEntry)?.toString("utf8") ?? "";
    const documentXml = readZipEntry(buffer, documentEntry)?.toString("utf8") ?? "";
    if (
      !contentTypes.includes(format.contentTypeMarker) ||
      /macroEnabled/i.test(contentTypes) ||
      !format.rootMarker.test(documentXml)
    ) {
      return null;
    }
    return format.mimeType;
  }

  const format = OPEN_DOCUMENT_FORMATS[extension];
  const mimeEntry = entries.get("mimetype");
  const contentEntry = entries.get("content.xml");
  const manifestEntry = entries.get("META-INF/manifest.xml");
  if (
    !mimeEntry ||
    !contentEntry ||
    !manifestEntry ||
    [...entries.keys()].some((name) => /^(?:Basic|Scripts)\//i.test(name))
  ) {
    return null;
  }
  const packageMimeType = readZipEntry(buffer, mimeEntry, 1024)?.toString("utf8");
  const contentXml = readZipEntry(buffer, contentEntry)?.toString("utf8") ?? "";
  if (
    packageMimeType !== format.packageMimeType ||
    !/<(?:\w+:)?document-content(?:\s|>)/.test(contentXml)
  ) {
    return null;
  }
  return format.mimeType;
}

function detectTextDocumentMimeType(buffer: Buffer, fileName: string): KycMimeType | null {
  const extension = documentExtension(fileName);
  if (extension === "rtf") {
    const content = buffer.subarray(0, 64).toString("ascii").replace(/^\uFEFF/, "").trimStart();
    return /^\{\\rtf\d*/i.test(content) ? KYC_UPLOAD_MIME_TYPES.rtf : null;
  }
  if (extension !== "txt" && extension !== "csv") return null;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    if (
      buffer.length === 0 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)
    ) {
      return null;
    }
    return extension === "txt" ? KYC_UPLOAD_MIME_TYPES.txt : KYC_UPLOAD_MIME_TYPES.csv;
  } catch {
    return null;
  }
}

function detectMimeType(buffer: Buffer, fileName: string): KycMimeType | null {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return KYC_UPLOAD_MIME_TYPES.pdf;
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return KYC_UPLOAD_MIME_TYPES.png;
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return KYC_UPLOAD_MIME_TYPES.jpeg;
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return KYC_UPLOAD_MIME_TYPES.webp;
  }
  return detectOfficePackageMimeType(buffer, fileName) ?? detectTextDocumentMimeType(buffer, fileName);
}

export function sanitizeKycFileName(input: string): string {
  const basename = input.replace(/\\/g, "/").split("/").pop() ?? "";
  const safe = basename
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .trim()
    .slice(0, 255);
  return safe || "document";
}

export function validateKycUpload(
  fileName: string,
  dataUrl: string,
  allowedMimeTypes: readonly KycMimeType[],
  maxSizeBytes: number,
): ValidatedKycUpload | null {
  const match = /^data:([^;,]+)?;base64,([A-Za-z0-9+/]+={0,2})$/i.exec(dataUrl);
  if (!match) return null;

  const declaredMime = match[1]?.toLowerCase() ?? "";
  const mimeIsGeneric =
    declaredMime === "" ||
    declaredMime === "application/octet-stream" ||
    declaredMime === "binary/octet-stream" ||
    declaredMime === "application/x-pdf" ||
    declaredMime === "application/zip" ||
    declaredMime === "application/x-zip-compressed" ||
    declaredMime === "text/rtf";
  if (!mimeIsGeneric && !allowedMimeTypes.includes(declaredMime as KycMimeType)) return null;

  const base64 = match[2];
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0 || buffer.length > maxSizeBytes) return null;
  if (buffer.toString("base64").replace(/=+$/, "") !== base64.replace(/=+$/, "")) return null;

  const detectedMime = detectMimeType(buffer, fileName);
  if (!detectedMime || !allowedMimeTypes.includes(detectedMime)) return null;
  if (!mimeIsGeneric && detectedMime !== declaredMime) return null;

  return {
    fileName: sanitizeKycFileName(fileName),
    dataUrl,
    mimeType: detectedMime,
    sizeBytes: buffer.length,
  };
}
