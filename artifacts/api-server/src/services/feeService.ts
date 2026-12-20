export type Country =
  | "CM" | "SN" | "CD" | "BJ" | "BF" | "CG" | "CI" | "GA" | "GM" | "GN" | "ML" | "TG" | "TD" | "CF"
  | "GH" | "KE" | "NE" | "NG" | "RW" | "TZ" | "UG" | "MZ" | "SL" | "ZM"
  | "US" | "FR" | "GB" | "CA";
export type Operator =
  | "MTN" | "ORANGE" | "MOOV" | "WAVE"
  | "AIRTEL" | "VODACOM" | "AFRICELL" | "QMONEY"
  | "CELLCOM" | "FREE" | "TOGOCEL" | "VODAFONE" | "MPESA" | "TKASH"
  | "TTCL" | "TIGO_PESA" | "EZY_PESA" | "HALO_PESA" | "BANK_TRANSFER"
  | "TOUCHCASH" | "YAS" | "CORIS" | "CELTIIS" | "AFRIMONEY"
  | "TMONEY" | "TOGOCOM" | "EMOLA" | "TELECEL" | "VOD" | "TIGO" | "ZAMTEL" | "MIX"
  | "EXPRESSO" | "DJAMO" | "WLIGDICASH"
  | "AMANATA" | "NITA" | "ZAMANI" | "EMONEY";
export type TransactionType = "DEPOSIT" | "WITHDRAWAL" | "TRANSFER";

interface FeeConfig {
  rate: number;
  minFee: number;
  maxFee: number | null;
}

type FeeTable = Partial<Record<Operator, Record<TransactionType, FeeConfig>>>;

const accountPeDefaultFees = (rate = 0.025): Record<TransactionType, FeeConfig> => ({
  DEPOSIT: { rate, minFee: 1, maxFee: null },
  WITHDRAWAL: { rate, minFee: 1, maxFee: null },
  TRANSFER: { rate, minFee: 1, maxFee: null },
});

// minFee = 1 (safety net only — never block small amounts with high minimums)
// maxFee = null (no cap — PixPay charges percentage only)
export const FEE_TABLE: Record<Country, FeeTable> = {
  // ─── XAF — commission PixPay 1.5% ─────────────────────────────────────────
  CM: {
    MTN:    { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
    ORANGE: { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
  },
  CG: {
    MTN:    { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
    AIRTEL: { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
  },
  GA: {
    AIRTEL: { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
    MTN:    { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
    MOOV:   { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
  },

  // ─── XOF — commission PixPay 1.9% ─────────────────────────────────────────
  CI: {
    MTN:    { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    ORANGE: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    MOOV:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    WAVE:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    DJAMO:  { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
  },
  SN: {
    ORANGE: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    FREE:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    WAVE:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    YAS:    { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    MIX:    { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    EXPRESSO: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    DJAMO:    { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    EMONEY:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
  },
  BF: {
    ORANGE: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    MOOV:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    WAVE:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    WLIGDICASH: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    CORIS:  { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    TOUCHCASH: accountPeDefaultFees(),
  },
  BJ: {
    MTN:  { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    MOOV: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    CELTIIS: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    CORIS: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
  },
  GM: {
    AFRICELL: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    QMONEY:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    AFRIMONEY: accountPeDefaultFees(),
    WAVE: accountPeDefaultFees(),
  },
  GN: {
    MTN:     { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    ORANGE:  { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    CELLCOM: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    AIRTEL:  { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
  },
  ML: {
    ORANGE: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    MOOV:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    WAVE:   { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
  },
  TG: {
    TOGOCEL: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    MOOV:    { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    TMONEY:  { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    TOGOCOM: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    CELTIIS: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    YAS:     { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
  },
  GH: {
    MTN: accountPeDefaultFees(),
    AIRTEL: accountPeDefaultFees(),
    VODAFONE: accountPeDefaultFees(),
    TELECEL: accountPeDefaultFees(),
  },
  KE: {
    AIRTEL: accountPeDefaultFees(),
    MPESA: accountPeDefaultFees(),
    TKASH: accountPeDefaultFees(),
  },
  NE: {
    AIRTEL: accountPeDefaultFees(),
    MOOV: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    AMANATA: { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    NITA:    { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    ZAMANI:  { DEPOSIT: { rate: 0.019, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.019, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
  },
  TD: {
    AIRTEL: { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
    MOOV:   { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
  },
  CF: {
    ORANGE:  { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
    TELECEL: { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
  },
  RW: {
    MTN: accountPeDefaultFees(),
    AIRTEL: accountPeDefaultFees(),
  },
  TZ: {
    TTCL: accountPeDefaultFees(),
    MPESA: accountPeDefaultFees(),
    AIRTEL: accountPeDefaultFees(),
    TIGO_PESA: accountPeDefaultFees(),
    EZY_PESA: accountPeDefaultFees(),
    HALO_PESA: accountPeDefaultFees(),
    VOD: accountPeDefaultFees(),
    TIGO: accountPeDefaultFees(),
  },
  UG: {
    MTN: accountPeDefaultFees(),
    AIRTEL: accountPeDefaultFees(),
  },
  MZ: {
    MPESA: accountPeDefaultFees(),
    EMOLA: accountPeDefaultFees(),
  },
  SL: {
    ORANGE: { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
    AFRICELL: { DEPOSIT: { rate: 0.015, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.015, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.015, minFee: 1, maxFee: null } },
  },
  ZM: {
    MTN: accountPeDefaultFees(),
    AIRTEL: accountPeDefaultFees(),
    ZAMTEL: accountPeDefaultFees(),
  },

  // ─── CDF — supplied dashboard routes: cashout 3.5% / cashin 3.0% ─────────
  CD: {
    VODACOM:  { DEPOSIT: { rate: 0.030, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.035, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    AIRTEL:   { DEPOSIT: { rate: 0.035, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.030, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    ORANGE:   { DEPOSIT: { rate: 0.035, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.030, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    AFRICELL: { DEPOSIT: { rate: 0.030, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.035, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    AFRIMONEY: { DEPOSIT: { rate: 0.035, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.030, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    MPESA: { DEPOSIT: { rate: 0.035, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.030, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
    MTN: { DEPOSIT: { rate: 0.030, minFee: 1, maxFee: null }, WITHDRAWAL: { rate: 0.035, minFee: 1, maxFee: null }, TRANSFER: { rate: 0.019, minFee: 1, maxFee: null } },
  },
  NG: {
    BANK_TRANSFER: accountPeDefaultFees(),
  },
  US: {},
  FR: {},
  GB: {},
  CA: {},
};

export const CURRENCY_MAP: Record<Country, string> = {
  CM: "XAF", CG: "XAF", GA: "XAF", TD: "XAF", CF: "XAF",
  SN: "XOF", BJ: "XOF", BF: "XOF", CI: "XOF", GM: "GMD", GN: "GNF", ML: "XOF", TG: "XOF", NE: "XOF",
  CD: "CDF",
  GH: "GHS", KE: "KES", NG: "NGN", RW: "RWF", TZ: "TZS", UG: "UGX",
  MZ: "MZN", SL: "XAF", ZM: "ZMW",
  US: "USD", FR: "EUR", GB: "GBP", CA: "CAD",
};

export function calculateFee(
  amount: number,
  country: Country,
  operator: Operator,
  type: TransactionType
): {
  grossAmount: number;
  feeRate: number;
  feeAmount: number;
  netAmount: number;
  currency: string;
  operator: string;
  country: string;
} {
  const config = FEE_TABLE[country]?.[operator]?.[type];
  if (!config) {
    throw new Error(`No fee config for ${country}/${operator}/${type}`);
  }

  let feeAmount = Math.round(amount * config.rate);
  feeAmount = Math.max(feeAmount, config.minFee);
  if (config.maxFee !== null) {
    feeAmount = Math.min(feeAmount, config.maxFee);
  }

  const netAmount = type === "DEPOSIT" ? amount - feeAmount : amount + feeAmount;

  return {
    grossAmount: amount,
    feeRate: config.rate,
    feeAmount,
    netAmount: Math.max(netAmount, 0),
    currency: CURRENCY_MAP[country],
    operator,
    country,
  };
}

/**
 * Calculate fee with optional rate override (from admin-set user fees).
 * If overrideRate is provided, it replaces the FEE_TABLE rate.
 */
export function calculateFeeWithRate(
  amount: number,
  country: Country,
  operator: Operator,
  type: TransactionType,
  overrideRate?: number,
): ReturnType<typeof calculateFee> {
  const config = FEE_TABLE[country]?.[operator]?.[type];
  if (!config) {
    throw new Error(`No fee config for ${country}/${operator}/${type}`);
  }

  const rate = overrideRate ?? config.rate;
  let feeAmount = Math.round(amount * rate);
  feeAmount = Math.max(feeAmount, config.minFee);
  if (config.maxFee !== null) {
    feeAmount = Math.min(feeAmount, config.maxFee);
  }

  const netAmount = type === "DEPOSIT" ? amount - feeAmount : amount + feeAmount;

  return {
    grossAmount: amount,
    feeRate: rate,
    feeAmount,
    netAmount: Math.max(netAmount, 0),
    currency: CURRENCY_MAP[country],
    operator,
    country,
  };
}

/**
 * Add a country tax to the complete merchant fee when the selected route
 * requires it. The existing fee calculation rounds to the currency's integer
 * unit, so the tax uses the same rounding rule.
 */
export function includeTaxInMerchantFee(
  fee: ReturnType<typeof calculateFee>,
  type: "DEPOSIT" | "WITHDRAWAL",
  taxRatePercent: number,
): ReturnType<typeof calculateFee> {
  if (!Number.isFinite(taxRatePercent) || taxRatePercent < 0 || taxRatePercent > 100) {
    throw new Error("Tax rate must be a finite percentage between 0 and 100.");
  }
  if (taxRatePercent === 0) return fee;

  const taxAmount = Math.round(fee.feeAmount * taxRatePercent / 100);
  const feeAmount = fee.feeAmount + taxAmount;
  const netAmount = type === "DEPOSIT"
    ? fee.grossAmount - feeAmount
    : fee.grossAmount + feeAmount;

  return {
    ...fee,
    feeRate: fee.feeRate * (1 + taxRatePercent / 100),
    feeAmount,
    netAmount: Math.max(netAmount, 0),
  };
}

/** Default YookPay margin applied on top of PixPay base rate when no custom override exists. */
export const DEFAULT_MARGIN = 0.025;

export function generateReference(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `YPY-${timestamp}-${random}`;
}
