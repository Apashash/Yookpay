import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, decimal, datetime, uniqueIndex } from "drizzle-orm/mysql-core";

export const globalOperatorFeesTable = mysqlTable("global_operator_fees", {
  id: int("id").autoincrement().primaryKey(),
  country: varchar("country", { length: 5 }).notNull(),
  operator: varchar("operator", { length: 30 }).notNull(),
  providerFee: decimal("provider_fee", { precision: 6, scale: 4 }).notNull(),
  yookMargin: decimal("yook_margin", { precision: 6, scale: 4 }).notNull(),
  providerFeeDeposit: decimal("provider_fee_deposit", { precision: 6, scale: 4 }),
  providerFeeWithdrawal: decimal("provider_fee_withdrawal", { precision: 6, scale: 4 }),
  yookMarginDeposit: decimal("yook_margin_deposit", { precision: 6, scale: 4 }),
  yookMarginWithdrawal: decimal("yook_margin_withdrawal", { precision: 6, scale: 4 }),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (table) => [
  uniqueIndex("global_operator_fees_uq").on(table.country, table.operator),
]);
