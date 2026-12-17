const INTERNAL_PROVIDER_METADATA_PREFIXES = [
  "provider",
  "accountpe",
  "afribapay",
  "enkap",
  "izichangepay",
  "maviance",
  "mesomb",
  "pawa",
  "paydunya",
  "pixpay",
];

const MERCHANT_REFERENCE_KEYS = [
  "externalReference",
  "external_reference",
  "merchantReference",
  "merchant_reference",
  "siteReference",
  "site_reference",
  "clientReference",
  "client_reference",
  "orderId",
  "order_id",
  "orderRef",
  "order_ref",
  "orderNumber",
  "order_number",
  "invoiceId",
  "invoice_id",
  "reference",
  "ref",
  "transactionReference",
  "transaction_reference",
  "merchantTransactionId",
  "merchant_transaction_id",
  "customRef",
  "custom_ref",
];

export function extractMerchantSiteReference(value: unknown): string | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) return null;

  const metadata = value as Record<string, unknown>;
  for (const key of MERCHANT_REFERENCE_KEYS) {
    const raw = metadata[key];
    if (typeof raw === "string" && raw.trim().length > 0) {
      return raw.trim();
    }
    if (typeof raw === "number" && Number.isFinite(raw)) {
      return String(raw);
    }
  }
  return null;
}

export function isApiPaymentMetadata(value: unknown): boolean {
  if (value == null || typeof value !== "object" || Array.isArray(value)) return false;

  const metadata = value as Record<string, unknown>;
  if (metadata.source === "API" || metadata.apiPayment === true) return true;
  if (typeof metadata.apiKeyId === "number" && Number.isFinite(metadata.apiKeyId)) return true;
  if (typeof metadata.notificationUrl === "string" && metadata.notificationUrl.trim().length > 0) return true;
  if (metadata.flow === "direct" || metadata.flow === "redirect") return true;
  return false;
}

/**
 * Keep provider routing and diagnostic fields in storage/admin views only.
 * Merchant-defined metadata remains available in transaction responses.
 */
export function serializePublicTransactionMetadata(value: unknown): unknown {
  if (value == null || typeof value !== "object" || Array.isArray(value)) return value ?? null;

  const metadata = value as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(metadata).filter(([key]) => {
      const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (["notificationurl", "webhookurl", "callbackurl"].includes(normalizedKey)) {
        return false;
      }
      return !INTERNAL_PROVIDER_METADATA_PREFIXES.some((prefix) => normalizedKey.startsWith(prefix));
    }),
  );
}
