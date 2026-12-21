import { z } from "zod";
import { ACCOUNT_NUMBER_PATTERN } from "./accountNumber";
import { extractMerchantSiteReference } from "./publicTransactionMetadata";

const merchantNotificationUrlSchema = z.string().url().refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}, "notificationUrl doit être une URL HTTPS sans identifiants.");

const MERCHANT_ACCOUNT_NUMBER_ERROR =
  "user_id doit être l’identifiant public à 9 chiffres de votre compte YookPay.";

const merchantIdentitySchema = {
  user_id: z.union([
    z.number().int().refine(
      (value) => ACCOUNT_NUMBER_PATTERN.test(String(value)),
      MERCHANT_ACCOUNT_NUMBER_ERROR,
    ).transform((value) => String(value)),
    z.string().trim().regex(
      ACCOUNT_NUMBER_PATTERN,
      MERCHANT_ACCOUNT_NUMBER_ERROR,
    ),
  ], {
    message: MERCHANT_ACCOUNT_NUMBER_ERROR,
  }),
};

const merchantReferenceValueSchema = z.union([
  z.string().trim().min(1).max(120),
  z.number().int().transform((value) => String(value)),
]);

const merchantWebhookAndReferenceFields = {
  notificationUrl:   merchantNotificationUrlSchema.optional(),
  notification_url:  merchantNotificationUrlSchema.optional(),
  webhookUrl:        merchantNotificationUrlSchema.optional(),
  webhook_url:       merchantNotificationUrlSchema.optional(),
  callbackUrl:       merchantNotificationUrlSchema.optional(),
  callback_url:      merchantNotificationUrlSchema.optional(),
  externalReference: merchantReferenceValueSchema.optional(),
  external_reference: merchantReferenceValueSchema.optional(),
  merchantReference: merchantReferenceValueSchema.optional(),
  merchant_reference: merchantReferenceValueSchema.optional(),
  siteReference:     merchantReferenceValueSchema.optional(),
  site_reference:    merchantReferenceValueSchema.optional(),
  clientReference:   merchantReferenceValueSchema.optional(),
  client_reference:  merchantReferenceValueSchema.optional(),
  orderId:           merchantReferenceValueSchema.optional(),
  order_id:          merchantReferenceValueSchema.optional(),
  reference:         merchantReferenceValueSchema.optional(),
};

export const payinSchema = z.object({
  ...merchantIdentitySchema,
  country:         z.string().length(2).toUpperCase(),
  operator:        z.string().min(2).max(20).toUpperCase(),
  phone:           z.string().min(6).max(20).optional().default(""),
  name:            z.string().trim().min(1).max(100).optional(),
  email:           z.string().email().optional(),
  amount:          z.number().int().positive(),
  omOtp:           z.string().optional(),
  ...merchantWebhookAndReferenceFields,
  metadata:        z.record(z.string(), z.unknown()).optional(),
});

export const payoutSchema = z.object({
  ...merchantIdentitySchema,
  country:         z.string().length(2).toUpperCase(),
  operator:        z.string().min(2).max(20).toUpperCase(),
  phone:           z.string().min(6).max(20),
  beneficiaryName: z.string().trim().min(2).max(120).optional(),
  bankCode:        z.string().trim().max(20).optional(),
  accountNumber:   z.string().trim().max(32).optional(),
  amount:          z.number().int().positive(),
  feeBearer:       z.enum(["SENDER", "RECIPIENT"]).default("SENDER"),
  ...merchantWebhookAndReferenceFields,
  metadata:        z.record(z.string(), z.unknown()).optional(),
});

const cryptoAmountSchema = z.union([
  z.string().regex(/^(?=.*[1-9])\d{1,18}(\.\d{1,2})?$/, "Montant USDT invalide"),
  z.number().min(0.01).max(1_000_000_000).refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
    "Montant USDT invalide",
  ),
]).transform((value) => typeof value === "number" ? value.toFixed(2) : value);

export const merchantCryptoDepositSchema = z.object({
  ...merchantIdentitySchema,
  amountUsdt: cryptoAmountSchema,
  networkCode: z.string().trim().min(1).max(40),
  reference: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email(),
  notificationUrl: merchantNotificationUrlSchema.optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const merchantCryptoWithdrawalSchema = z.object({
  ...merchantIdentitySchema,
  amountUsdt: cryptoAmountSchema,
  address: z.string().trim().min(20).max(200),
  networkCode: z.string().trim().min(1).max(40),
  reference: z.string().trim().min(1).max(120),
  notificationUrl: merchantNotificationUrlSchema.optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export function resolveMerchantNotificationUrl(
  input: {
    notificationUrl?: string;
    notification_url?: string;
    webhookUrl?: string;
    webhook_url?: string;
    callbackUrl?: string;
    callback_url?: string;
  },
  fallbackUserWebhookUrl?: string | null,
): string | null {
  const candidates = [
    input.notificationUrl,
    input.notification_url,
    input.webhookUrl,
    input.webhook_url,
    input.callbackUrl,
    input.callback_url,
    fallbackUserWebhookUrl ?? undefined,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return null;
}

export function resolveMerchantSiteReference(
  input: {
    externalReference?: string;
    external_reference?: string;
    merchantReference?: string;
    merchant_reference?: string;
    siteReference?: string;
    site_reference?: string;
    clientReference?: string;
    client_reference?: string;
    orderId?: string;
    order_id?: string;
    reference?: string;
  },
  metadata?: Record<string, unknown>,
): string | null {
  const candidates = [
    input.externalReference,
    input.external_reference,
    input.merchantReference,
    input.merchant_reference,
    input.siteReference,
    input.site_reference,
    input.clientReference,
    input.client_reference,
    input.orderId,
    input.order_id,
    input.reference,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return extractMerchantSiteReference(metadata);
}

export function validateMerchantRequiredFields(input: {
  merchantSiteReference: string | null;
  notificationUrl: string | null;
}): string | null {
  if (!input.merchantSiteReference) {
    return "La référence de votre site marchand (reference, orderId ou externalReference) est obligatoire.";
  }
  if (!input.notificationUrl) {
    return "notificationUrl est obligatoire car aucune URL webhook n’est configurée sur votre compte YookPay.";
  }
  return null;
}

export type MerchantKeyType = "payin" | "payout";
export type PaymentProvider =
  | "PIXPAY"
  | "MAVIANCE"
  | "PAWAPAY"
  | "ACCOUNTPE"
  | "PAYDUNYA"
  | "MESOMB"
  | "AFRIBAPAY";

export function merchantKeyMatchesEndpoint(
  actualType: string,
  endpointType: MerchantKeyType,
): boolean {
  return actualType === endpointType;
}

export function merchantUserIdMatches(
  submittedAccountNumber: string,
  keyOwnerAccountNumber: string | null | undefined,
): boolean {
  if (!keyOwnerAccountNumber || !ACCOUNT_NUMBER_PATTERN.test(keyOwnerAccountNumber)) {
    return false;
  }
  return submittedAccountNumber === keyOwnerAccountNumber;
}

export type MerchantFeeBreakdown = {
  total: number;
  providerFee: number;
  margin: number;
};

export function resolveMerchantFeeBreakdown(
  customFee: MerchantFeeBreakdown | null,
  legacyFee: number | null,
  globalFee: MerchantFeeBreakdown | undefined,
): MerchantFeeBreakdown | undefined {
  if (customFee) return customFee;
  if (legacyFee !== null) {
    return { total: legacyFee, providerFee: legacyFee, margin: 0 };
  }
  return globalFee;
}

const PAYMENT_PROVIDERS: ReadonlySet<PaymentProvider> = new Set([
  "PIXPAY",
  "MAVIANCE",
  "PAWAPAY",
  "ACCOUNTPE",
  "PAYDUNYA",
  "MESOMB",
  "AFRIBAPAY",
]);

export function resolvePaymentProvider(
  configuredProvider: string | null | undefined,
  environmentProvider: string | undefined,
): PaymentProvider {
  const configured = configuredProvider?.toUpperCase();
  if (configured && PAYMENT_PROVIDERS.has(configured as PaymentProvider)) {
    return configured as PaymentProvider;
  }

  const environment = environmentProvider?.toUpperCase();
  return environment === "MAVIANCE" || environment === "PAWAPAY"
    ? environment
    : "PIXPAY";
}
