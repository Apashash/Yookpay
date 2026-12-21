import { sql } from "drizzle-orm";
import { db } from "@workspace/db";

export type MinimumOperation = "DEPOSIT" | "WITHDRAWAL";
export type CurrencyMinimum = { deposit: number; withdrawal: number };

const CONFIG_PREFIX = "transaction_minimums:";
const EXTRA_CURRENCIES = ["USD", "EUR", "GBP", "CAD", "USDT"] as const;
const CARD_CURRENCIES = new Set(["USD", "EUR", "GBP", "CAD"]);

export function parseCurrencyMinimum(value: unknown): CurrencyMinimum | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const deposit = Number(record["deposit"]);
  const withdrawal = Number(record["withdrawal"]);
  if (
    !Number.isFinite(deposit) || deposit <= 0 ||
    !Number.isFinite(withdrawal) || withdrawal <= 0
  ) return null;
  return { deposit, withdrawal };
}

export async function getTransactionMinimums(): Promise<Record<string, CurrencyMinimum>> {
  const [catalogResult, configResult] = await Promise.all([
    db.execute(sql`
      SELECT currency, MAX(minimum_amount) AS minimum_amount
      FROM country_operator_catalog
      WHERE is_active = TRUE
      GROUP BY currency
    `),
    db.execute(sql`
      SELECT "key", value
      FROM platform_config
      WHERE "key" LIKE 'transaction_minimums:%'
    `),
  ]);

  const minimums: Record<string, CurrencyMinimum> = {};
  for (const row of catalogResult.rows as Array<{ currency: unknown; minimum_amount: unknown }>) {
    const currency = String(row.currency ?? "").toUpperCase();
    const amount = Number(row.minimum_amount);
    if (currency && Number.isFinite(amount) && amount > 0) {
      minimums[currency] = { deposit: amount, withdrawal: amount };
    }
  }
  for (const currency of EXTRA_CURRENCIES) {
    minimums[currency] ??= {
      deposit: currency === "USDT" ? 1 : CARD_CURRENCIES.has(currency) ? 100 : 50,
      withdrawal: currency === "USDT" ? 1 : CARD_CURRENCIES.has(currency) ? 100 : 50,
    };
  }

  for (const row of configResult.rows as Array<{ key: unknown; value: unknown }>) {
    const key = String(row.key ?? "");
    if (!key.startsWith(CONFIG_PREFIX)) continue;
    const currency = key.slice(CONFIG_PREFIX.length).toUpperCase();
    if (!currency || !minimums[currency]) continue;
    try {
      const parsed = parseCurrencyMinimum(JSON.parse(String(row.value)));
      if (parsed) minimums[currency] = parsed;
    } catch {
      // Ignore malformed stored values and retain the safe catalog defaults.
    }
  }

  return Object.fromEntries(Object.entries(minimums).sort(([left], [right]) => left.localeCompare(right)));
}

export async function getTransactionMinimum(
  currency: string,
  operation: MinimumOperation,
): Promise<number> {
  const normalizedCurrency = currency.toUpperCase();
  const minimums = await getTransactionMinimums();
  const minimum = minimums[normalizedCurrency]?.[
    operation === "DEPOSIT" ? "deposit" : "withdrawal"
  ];
  if (!Number.isFinite(minimum) || minimum <= 0) {
    throw new Error(`Minimum amount is not configured for ${normalizedCurrency}.`);
  }
  return minimum;
}

export function transactionMinimumConfigKey(currency: string): string {
  return `${CONFIG_PREFIX}${currency.toUpperCase()}`;
}
