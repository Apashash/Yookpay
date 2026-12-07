/**
 * Project only the fields the account portal needs.
 * Admin review notes and KYB override reasons stay in the admin-only endpoints.
 */
export function projectCustomerKycProfile(raw: Record<string, unknown>) {
  return {
    userId: raw.user_id,
    fullName: raw.full_name,
    dateOfBirth: raw.date_of_birth,
    docType: raw.doc_type,
    docNumber: raw.doc_number,
    kycStatus: raw.kyc_status,
    kybStatus: raw.kyb_status,
    businessDescription: raw.business_description,
    businessWebsite: raw.business_website,
    businessCategory: raw.business_category,
    businessType: raw.business_type,
    niuNumber: raw.niu_number,
    rccmNumber: raw.rccm_number,
    signatureData: raw.signature_data,
  };
}
