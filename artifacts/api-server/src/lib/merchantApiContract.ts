import { z } from "zod";
import { ACCOUNT_NUMBER_PATTERN } from "./accountNumber";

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

export const payinSchema = z.object({
  ...merchantIdentitySchema,
  country:         z.string().length(2).toUpperCase(),
  operator:        z.string().min(2).max(20).toUpperCase(),
  phone:           z.string().min(6).max(20).optional().default(""),
  name:            z.string().trim().min(1).max(100).optional(),
  email:           z.string().email().optional(),
  amount:          z.number().int().positive(),
  omOtp:           z.string().optional(),
  notificationUrl: merchantNotificationUrlSchema.optional(),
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
  notificationUrl: merchantNotificationUrlSchema.optional(),
  metadata:        z.record(z.string(), z.unknown()).optional(),
});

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
