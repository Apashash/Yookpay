import { pgTable, bigserial, integer, varchar, numeric, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { transactionsTable } from "./transactions";
import { walletsTable } from "./wallets";

export const walletLedgerTable = pgTable("wallet_ledger", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  transactionId: integer("transaction_id").notNull().references(() => transactionsTable.id),
  walletId: integer("wallet_id").notNull().references(() => walletsTable.id),
  movementType: varchar("movement_type", { length: 20 }).notNull(),
  amount: numeric("amount", { precision: 18, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("wallet_ledger_tx_movement_uq").on(table.transactionId, table.movementType),
  index("wallet_ledger_wallet_idx").on(table.walletId),
]);
