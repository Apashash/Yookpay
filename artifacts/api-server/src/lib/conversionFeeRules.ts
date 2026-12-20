import { db } from "@workspace/db";
import { conversionFeeRulesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

export const CONVERSION_FEE_RULES = [
  {
    pair: "XAF:XAF",
    title: "XAF → XAF",
    description: "Famille XAF vers un autre pays de la famille XAF.",
    providerLabel: "Frais opérateurs",
  },
  {
    pair: "XOF:XOF",
    title: "XOF → XOF",
    description: "Famille XOF vers un autre pays de la famille XOF.",
    providerLabel: "Frais opérateurs",
  },
  {
    pair: "XOF:XAF",
    title: "XOF → XAF",
    description: "Famille XOF vers la famille XAF.",
    providerLabel: "Frais opérateurs constant",
  },
  {
    pair: "XAF:XOF",
    title: "XAF → XOF",
    description: "Famille XAF vers la famille XOF.",
    providerLabel: "Frais opérateurs constant",
  },
  {
    pair: "CDF:CFA",
    title: "CDF → XAF / XOF",
    description: "Franc congolais vers les monnaies de la zone CFA.",
    providerLabel: "Frais fournisseur",
  },
  {
    pair: "CFA:CDF",
    title: "XAF / XOF → CDF",
    description: "Monnaies de la zone CFA vers le franc congolais.",
    providerLabel: "Frais fournisseur",
  },
  {
    pair: "CFA:USDT",
    title: "XAF / XOF → USDT",
    description: "Zone CFA vers USDT TRC20 (Tron).",
    providerLabel: "Frais fournisseur",
  },
  {
    pair: "USDT:CFA",
    title: "USDT → XAF / XOF",
    description: "USDT TRC20 (Tron) vers la zone CFA.",
    providerLabel: "Frais fournisseur",
  },
] as const;

export type ConversionFeePair = typeof CONVERSION_FEE_RULES[number]["pair"];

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
  if (CFA_CURRENCIES.has(from) && to === "USDT") return "CFA:USDT";
  if (from === "USDT" && CFA_CURRENCIES.has(to)) return "USDT:CFA";
  return null;
}

export async function getConversionFeeRates(fromCurrency: string, toCurrency: string) {
  const pair = resolveConversionFeePair(fromCurrency, toCurrency);
  if (!pair) return null;

  const [rule] = await db
    .select()
    .from(conversionFeeRulesTable)
    .where(eq(conversionFeeRulesTable.pair, pair))
    .limit(1);
  if (!rule) {
    throw new Error(`Conversion fee rule ${pair} is not configured`);
  }

  const providerFeeRate = Number(rule.providerFeeRate);
  const yookpayMarginRate = Number(rule.yookpayMarginRate);
  return {
    pair,
    providerFeeRate,
    yookpayMarginRate,
    feeRate: providerFeeRate + yookpayMarginRate,
  };
}

export async function getAdminConversionFeeRules() {
  const rows = await db.select().from(conversionFeeRulesTable);
  const byPair = new Map(rows.map((row) => [row.pair, row]));
  return CONVERSION_FEE_RULES.map((definition) => {
    const row = byPair.get(definition.pair);
    if (!row) throw new Error(`Conversion fee rule ${definition.pair} is not configured`);
    return {
      ...definition,
      providerFeeRate: Number(row.providerFeeRate),
      yookpayMarginRate: Number(row.yookpayMarginRate),
      feeRate: Number(row.providerFeeRate) + Number(row.yookpayMarginRate),
    };
  });
}
