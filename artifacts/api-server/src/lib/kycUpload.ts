export const KYC_UPLOAD_MIME_TYPES = {
  pdf: "application/pdf",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;

export type KycMimeType = (typeof KYC_UPLOAD_MIME_TYPES)[keyof typeof KYC_UPLOAD_MIME_TYPES];

export type ValidatedKycUpload = {
  fileName: string;
  dataUrl: string;
  mimeType: KycMimeType;
  sizeBytes: number;
};

function detectMimeType(buffer: Buffer): KycMimeType | null {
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
  return null;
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
  const match = /^data:(application\/pdf|image\/jpeg|image\/png|image\/webp|application\/octet-stream|binary\/octet-stream|application\/x-pdf)?;base64,([A-Za-z0-9+/]+={0,2})$/i.exec(dataUrl);
  if (!match) return null;

  const declaredMime = match[1]?.toLowerCase() ?? "";
  const mimeIsGeneric =
    declaredMime === "" ||
    declaredMime === "application/octet-stream" ||
    declaredMime === "binary/octet-stream" ||
    declaredMime === "application/x-pdf";
  if (!mimeIsGeneric && !allowedMimeTypes.includes(declaredMime as KycMimeType)) return null;

  const base64 = match[2];
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0 || buffer.length > maxSizeBytes) return null;
  if (buffer.toString("base64").replace(/=+$/, "") !== base64.replace(/=+$/, "")) return null;

  const detectedMime = detectMimeType(buffer);
  if (!detectedMime || !allowedMimeTypes.includes(detectedMime)) return null;
  if (!mimeIsGeneric && detectedMime !== declaredMime) return null;

  return {
    fileName: sanitizeKycFileName(fileName),
    dataUrl,
    mimeType: detectedMime,
    sizeBytes: buffer.length,
  };
}
