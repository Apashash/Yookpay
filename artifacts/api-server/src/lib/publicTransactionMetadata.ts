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
      return !INTERNAL_PROVIDER_METADATA_PREFIXES.some((prefix) => normalizedKey.startsWith(prefix));
    }),
  );
}
