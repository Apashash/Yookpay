export type ConversionFeePair =
  | "XAF:XAF"
  | "XOF:XOF"
  | "XOF:XAF"
  | "XAF:XOF"
  | "CDF:CFA"
  | "CFA:CDF"
  | "CFA:USDT"
  | "USDT:CFA";

const CFA_CURRENCIES = new Set(["XAF", "XOF"]);

export function calculateConversionAmounts(
  amount: number,
  rate: number,
  providerFeeRate: number,
  yookpayMarginRate: number,
) {
  const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
  const providerFee = roundMoney(amount * providerFeeRate);
  const margin = roundMoney(amount * yookpayMarginRate);
  const feeAmount = providerFee + margin;
  const netSourceAmount = roundMoney(amount - feeAmount);
  return {
    providerFee,
    margin,
    feeAmount,
    netSourceAmount,
    convertedAmount: roundMoney(netSourceAmount * rate),
  };
}

export function resolveConversionFeePair(fromCurrency: string, toCurrency: string): ConversionFeePair | null {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();

  if (from === to && CFA_CURRENCIES.has(from)) return `${from}:${to}` as ConversionFeePair;
  if (CFA_CURRENCIES.has(from) && CFA_CURRENCIES.has(to)) return `${from}:${to}` as ConversionFeePair;
  if (from === "CDF" && CFA_CURRENCIES.has(to)) return "CDF:CFA";
  if (CFA_CURRENCIES.has(from) && to === "CDF") return "CFA:CDF";
  if ((CFA_CURRENCIES.has(from) || from === "CDF") && to === "USDT") return "CFA:USDT";
  if (from === "USDT" && (CFA_CURRENCIES.has(to) || to === "CDF")) return "USDT:CFA";
  return null;
}
