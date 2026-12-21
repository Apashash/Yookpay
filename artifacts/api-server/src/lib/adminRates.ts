// Admin-defined USDT exchange rates
// rate = 0 means "use live market rate from fxRates.ts"
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { convertCurrencyIfAvailable, DEFAULT_MIN_EXCHANGE_XAF, roundUpMinimumAmount } from "./fxRates";

export const USDT_PAIRS = [
  "USDT_XAF", "XAF_USDT", "USDT_XOF", "XOF_USDT", "USDT_CDF", "CDF_USDT",
  "USDT_GMD", "GMD_USDT", "USDT_GNF", "GNF_USDT", "EXCHANGE_FEE", "EXCHANGE_MIN_XAF",
] as const;
export type UsdtPair = typeof USDT_PAIRS[number];

export const DEFAULT_EXCHANGE_FEE = 0.02; // 2%
export const EXCHANGE_MINIMUM_XAF_KEY = "EXCHANGE_MIN_XAF";

export async function getAllUsdtRates(): Promise<Record<string, number>> {
  const result = await db.execute(sql`SELECT pair, rate FROM usdt_rates ORDER BY pair`);
  const rates: Record<string, number> = {};
  for (const row of result.rows) {
    rates[(row as any).pair] = parseFloat((row as any).rate ?? "0");
  }
  return rates;
}

export async function getAdminRate(pair: string): Promise<number | null> {
  const result = await db.execute(sql`SELECT rate FROM usdt_rates WHERE pair = ${pair} LIMIT 1`);
  if (!result.rows.length) return null;
  const r = parseFloat((result.rows[0] as any).rate ?? "0");
  return r > 0 ? r : null;
}

export async function setUsdtRate(pair: string, rate: number): Promise<void> {
  await db.execute(sql`
    INSERT INTO usdt_rates (pair, rate, updated_at)
    VALUES (${pair}, ${rate}, NOW())
    ON CONFLICT (pair) DO UPDATE SET rate = EXCLUDED.rate, updated_at = NOW()
  `);
}

// Convert using admin rate if set, otherwise fall back to live FX
export async function convertWithAdminRate(amount: number, from: string, to: string): Promise<number> {
  const adminRate = await getAdminRate(`${from}_${to}`);
  if (adminRate !== null) return amount * adminRate;
  const marketConversion = await convertCurrencyIfAvailable(amount, from, to);
  if (marketConversion === null) {
    throw new Error(`Taux de marché indisponible pour ${from}/${to}`);
  }
  return marketConversion;
}

// Get the effective rate (admin or live) for 1 [from] → [to]
export async function getEffectiveRate(from: string, to: string): Promise<number> {
  const adminRate = await getAdminRate(`${from}_${to}`);
  if (adminRate !== null) return adminRate;
  const marketRate = await convertCurrencyIfAvailable(1, from, to);
  if (marketRate === null) {
    throw new Error(`Taux de marché indisponible pour ${from}/${to}`);
  }
  return marketRate;
}

// Get the admin-configured exchange fee rate (decimal), fallback 2%
export async function getExchangeFeeRate(): Promise<number> {
  const rate = await getAdminRate("EXCHANGE_FEE");
  return rate !== null ? rate : DEFAULT_EXCHANGE_FEE;
}

export async function getMinimumExchangeXaf(): Promise<number> {
  const minimum = await getAdminRate(EXCHANGE_MINIMUM_XAF_KEY);
  return minimum ?? DEFAULT_MIN_EXCHANGE_XAF;
}

export async function getConfiguredMinimumExchangeAmount(currency: string): Promise<number> {
  const normalizedCurrency = currency.toUpperCase();
  const minimumXaf = await getMinimumExchangeXaf();
  const rateToXaf = normalizedCurrency === "XAF" || normalizedCurrency === "XOF"
    ? 1
    : await getEffectiveRate(normalizedCurrency, "XAF");

  if (!Number.isFinite(rateToXaf) || rateToXaf <= 0) {
    throw new Error(`Cannot calculate the exchange minimum for ${normalizedCurrency}`);
  }

  return roundUpMinimumAmount(minimumXaf / rateToXaf, normalizedCurrency);
}
