import { db } from "@workspace/db";
import { conversionFeeRulesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { resolveConversionFeePair, type ConversionFeePair } from "./conversionFeeMath";
export { calculateConversionAmounts, resolveConversionFeePair } from "./conversionFeeMath";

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
    title: "XAF / XOF / CDF → USDT",
    description: "Zone CFA et franc congolais vers USDT TRC20. Les mêmes frais s’appliquent à ces routes.",
    providerLabel: "Frais fournisseur",
  },
  {
    pair: "USDT:CFA",
    title: "USDT → XAF / XOF / CDF",
    description: "USDT TRC20 vers la zone CFA et le franc congolais. Les mêmes frais s’appliquent à ces routes.",
    providerLabel: "Frais fournisseur",
  },
] as const;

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
