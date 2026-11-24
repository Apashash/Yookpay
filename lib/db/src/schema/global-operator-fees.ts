import { pgTable, serial, varchar, numeric, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const globalOperatorFeesTable = pgTable("global_operator_fees", {
  id: serial("id").primaryKey(),
  country: varchar("country", { length: 5 }).notNull(),
  operator: varchar("operator", { length: 30 }).notNull(),
  providerFee: numeric("provider_fee", { precision: 6, scale: 4 }).notNull(),
  yookMargin: numeric("yook_margin", { precision: 6, scale: 4 }).notNull(),
  providerFeeDeposit: numeric("provider_fee_deposit", { precision: 6, scale: 4 }),
  providerFeeWithdrawal: numeric("provider_fee_withdrawal", { precision: 6, scale: 4 }),
  yookMarginDeposit: numeric("yook_margin_deposit", { precision: 6, scale: 4 }),
  yookMarginWithdrawal: numeric("yook_margin_withdrawal", { precision: 6, scale: 4 }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("global_operator_fees_uq").on(table.country, table.operator),
]);
