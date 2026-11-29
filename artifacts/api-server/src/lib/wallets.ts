import { db } from "@workspace/db";
import { transactionsTable, walletsTable } from "@workspace/db/schema";
import { and, eq, inArray, sum } from "drizzle-orm";
import { sql } from "drizzle-orm";

/**
 * Wallets are scoped to a currency jurisdiction.  Do not look up a fiat wallet
 * by currency alone: XAF/XOF/CDF may be held separately for each country.
 */
export function walletCountry(currency: string, country?: string | null): string {
  return currency.toUpperCase() === "USDT" ? "ZZ" : (country ?? "").toUpperCase();
}

export function walletBalanceKey(currency: string, country?: string | null): string {
  return `${currency.toUpperCase()}:${walletCountry(currency, country)}`;
}

export async function getPendingDepositBalances(userId: number): Promise<Map<string, number>> {
  const rows = await db
    .select({
      currency: transactionsTable.currency,
      country: transactionsTable.country,
      amount: sum(transactionsTable.amount),
    })
    .from(transactionsTable)
    .where(and(
      eq(transactionsTable.userId, userId),
      inArray(transactionsTable.type, ["DEPOSIT", "CARD_DEPOSIT"]),
      eq(transactionsTable.status, "PENDING"),
    ))
    .groupBy(transactionsTable.currency, transactionsTable.country);

  const balances = new Map<string, number>();
  for (const row of rows) {
    // Fiat deposits must retain their country wallet; only USDT has a global wallet.
    if (row.currency.toUpperCase() !== "USDT" && !row.country) continue;
    balances.set(
      walletBalanceKey(row.currency, row.country),
      Number(row.amount ?? 0),
    );
  }
  return balances;
}

export async function getOrCreateWallet(userId: number, currency: string, country?: string | null) {
  const normalizedCurrency = currency.toUpperCase();
  const normalizedCountry = walletCountry(normalizedCurrency, country);
  if (!normalizedCountry) throw new Error("A country is required for a fiat wallet");

  // The database unique key makes this safe when payment initiation/IPNs race.
  await db.execute(sql`
    INSERT INTO wallets (user_id, currency, country, balance, locked_balance)
    VALUES (${userId}, ${normalizedCurrency}, ${normalizedCountry}, 0, 0)
    ON CONFLICT (user_id, currency, country) DO NOTHING
  `);
  const [wallet] = await db.select().from(walletsTable)
    .where(and(
      eq(walletsTable.userId, userId),
      eq(walletsTable.currency, normalizedCurrency),
      eq(walletsTable.country, normalizedCountry),
    ))
    .limit(1);
  if (!wallet) throw new Error("Unable to create country wallet");
  return wallet;
}