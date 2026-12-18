import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import { KYC_UPLOAD_MIME_TYPES, type KycMimeType } from "./kycUpload";

export const KYC_DOCUMENT_MIME_TYPES = Object.values(KYC_UPLOAD_MIME_TYPES) as KycMimeType[];
export type KycDocumentMimeType = KycMimeType;
export type KycStoredDocumentType =
  | "ID_FRONT"
  | "ID_BACK"
  | "SELFIE"
  | "KYB_STATUTS"
  | "KYB_RCCM"
  | "KYB_NIU"
  | "KYB_PLAN_LOC"
  | "KYB_CONTRACT"
  | "KYB_DECLARATION"
  | "KYB_CREATION_CERTIFICATE"
  | "KYB_SIGNATURE";

const STORAGE_REFERENCE_PREFIX = "r2://";
const EXTENSION_BY_MIME: Record<KycDocumentMimeType, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "application/vnd.oasis.opendocument.text": "odt",
  "application/vnd.oasis.opendocument.spreadsheet": "ods",
  "application/vnd.oasis.opendocument.presentation": "odp",
  "application/rtf": "rtf",
  "text/plain": "txt",
  "text/csv": "csv",
};

const DOCUMENT_KEY_PARTS: Record<KycStoredDocumentType, { folder: "kyc" | "kyb"; label: string }> = {
  ID_FRONT: { folder: "kyc", label: "id-front" },
  ID_BACK: { folder: "kyc", label: "id-back" },
  SELFIE: { folder: "kyc", label: "selfie" },
  KYB_STATUTS: { folder: "kyb", label: "statuts" },
  KYB_RCCM: { folder: "kyb", label: "rccm" },
  KYB_NIU: { folder: "kyb", label: "niu" },
  KYB_PLAN_LOC: { folder: "kyb", label: "plan-loc" },
  KYB_CONTRACT: { folder: "kyb", label: "contract" },
  KYB_DECLARATION: { folder: "kyb", label: "declaration" },
  KYB_CREATION_CERTIFICATE: { folder: "kyb", label: "creation-certificate" },
  KYB_SIGNATURE: { folder: "kyb", label: "signature" },
};

export class R2StorageConfigurationError extends Error {
  constructor() {
    super("R2 document storage is not configured.");
    this.name = "R2StorageConfigurationError";
  }
}

type R2Configuration = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
};

let cachedClient: S3Client | null = null;
let cachedConfiguration: R2Configuration | null = null;

function getConfiguration(): R2Configuration {
  const configuration = {
    accountId: process.env.R2_ACCOUNT_ID?.trim() ?? "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim() ?? "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "",
    bucketName: process.env.R2_BUCKET_NAME?.trim() ?? "",
  };
  if (Object.values(configuration).some((value) => !value)) {
    throw new R2StorageConfigurationError();
  }
  return configuration;
}

function getClient(configuration: R2Configuration): S3Client {
  if (
    !cachedClient ||
    !cachedConfiguration ||
    Object.keys(configuration).some(
      (key) => configuration[key as keyof R2Configuration] !== cachedConfiguration?.[key as keyof R2Configuration],
    )
  ) {
    cachedClient?.destroy();
    cachedConfiguration = configuration;
    cachedClient = new S3Client({
      endpoint: `https://${configuration.accountId}.r2.cloudflarestorage.com`,
      region: "auto",
      credentials: {
        accessKeyId: configuration.accessKeyId,
        secretAccessKey: configuration.secretAccessKey,
      },
    });
  }
  return cachedClient;
}

export function buildKycR2ObjectKey(
  documentType: KycStoredDocumentType,
  mimeType: KycDocumentMimeType,
): string {
  const parts = DOCUMENT_KEY_PARTS[documentType];
  return `${parts.folder}/${parts.label}/${parts.label}-${randomUUID()}.${EXTENSION_BY_MIME[mimeType]}`;
}

export function toKycR2StorageReference(objectKey: string): string {
  if (!isValidKycR2ObjectKey(objectKey)) {
    throw new Error("Invalid KYC R2 object key.");
  }
  return `${STORAGE_REFERENCE_PREFIX}${objectKey}`;
}

export function fromKycR2StorageReference(reference: string | null | undefined): string | null {
  if (!reference?.startsWith(STORAGE_REFERENCE_PREFIX)) return null;
  const objectKey = reference.slice(STORAGE_REFERENCE_PREFIX.length);
  return isValidKycR2ObjectKey(objectKey) ? objectKey : null;
}

function isValidKycR2ObjectKey(objectKey: string): boolean {
  return /^(?:kyc\/(?:id-front|id-back|selfie)|kyb\/(?:statuts|rccm|niu|plan-loc|contract|declaration|creation-certificate|signature))\/[a-z-]+-[0-9a-f-]{36}\.(?:pdf|jpg|png|webp|docx|xlsx|pptx|odt|ods|odp|rtf|txt|csv)$/.test(objectKey);
}

export function parseLegacyKycDataUrl(value: string | null | undefined): {
  bytes: Buffer;
  mimeType: KycDocumentMimeType;
} | null {
  if (!value) return null;
  const match = /^data:(application\/pdf|image\/jpeg|image\/png|image\/webp);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(value);
  if (!match) return null;

  const mimeType = match[1].toLowerCase() as KycDocumentMimeType;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length === 0 || bytes.toString("base64").replace(/=+$/, "") !== match[2].replace(/=+$/, "")) {
    return null;
  }
  return { bytes, mimeType };
}

export async function putKycR2Object(
  objectKey: string,
  bytes: Buffer,
  contentType: KycDocumentMimeType,
): Promise<void> {
  const configuration = getConfiguration();
  await getClient(configuration).send(new PutObjectCommand({
    Bucket: configuration.bucketName,
    Key: objectKey,
    Body: bytes,
    ContentLength: bytes.length,
    ContentType: contentType,
    CacheControl: "private, no-store",
  }));
}

export async function getKycR2Object(objectKey: string): Promise<{
  body: Readable;
  contentType: string | undefined;
  contentLength: number | undefined;
}> {
  const configuration = getConfiguration();
  const response = await getClient(configuration).send(new GetObjectCommand({
    Bucket: configuration.bucketName,
    Key: objectKey,
  }));
  if (!response.Body || typeof (response.Body as Readable).pipe !== "function") {
    throw new Error("R2 returned no readable document body.");
  }
  return {
    body: response.Body as Readable,
    contentType: response.ContentType,
    contentLength: response.ContentLength,
  };
}

export async function deleteKycR2Object(objectKey: string): Promise<void> {
  const configuration = getConfiguration();
  await getClient(configuration).send(new DeleteObjectCommand({
    Bucket: configuration.bucketName,
    Key: objectKey,
  }));
}

export async function deleteKycR2Reference(reference: string | null | undefined): Promise<void> {
  const objectKey = fromKycR2StorageReference(reference);
  if (objectKey) await deleteKycR2Object(objectKey);
}
