export interface ReviewedDocumentStatus {
  type: string;
  status?: string;
}

export function hasRequiredDocumentTypes(
  documents: readonly Pick<ReviewedDocumentStatus, "type">[],
  requiredTypes: readonly string[],
): boolean {
  return missingRequiredDocumentTypes(documents, requiredTypes).length === 0;
}

export function missingRequiredDocumentTypes(
  documents: readonly Pick<ReviewedDocumentStatus, "type">[],
  requiredTypes: readonly string[],
): string[] {
  const uploadedTypes = new Set(documents.map((document) => document.type));
  return requiredTypes.filter((type) => !uploadedTypes.has(type));
}

export function shouldPreserveApprovedKybStatus(
  documentType: string,
  kybStatus: string | null | undefined,
): boolean {
  return documentType === "KYB_CREATION_CERTIFICATE" &&
    (kybStatus === "APPROVED" || kybStatus === "VERIFIED");
}

export function areAllRequiredDocumentsRejected(
  documents: readonly ReviewedDocumentStatus[],
  requiredTypes: readonly string[],
): boolean {
  return hasRequiredDocumentTypes(documents, requiredTypes) &&
    requiredTypes.every((type) => {
      const matchingDocuments = documents.filter((document) => document.type === type);
      return matchingDocuments.length > 0 &&
        matchingDocuments.every((document) => document.status === "REJECTED");
    });
}
