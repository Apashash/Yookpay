import { sql } from "drizzle-orm";
import { mysqlTable, bigint, int, varchar, decimal, datetime, uniqueIndex, index } from "drizzle-orm/mysql-core";
import { transactionsTable } from "./transactions";
import { walletsTable } from "./wallets";

export const walletLedgerTable = mysqlTable("wallet_ledger", {
  id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
  transactionId: int("transaction_id").notNull().references(() => transactionsTable.id),
  walletId: int("wallet_id").notNull().references(() => walletsTable.id),
  movementType: varchar("movement_type", { length: 20 }).notNull(),
  amount: decimal("amount", { precision: 18, scale: 2 }).notNull(),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (table) => [
  uniqueIndex("wallet_ledger_tx_movement_uq").on(table.transactionId, table.movementType),
  index("wallet_ledger_wallet_idx").on(table.walletId),
]);
