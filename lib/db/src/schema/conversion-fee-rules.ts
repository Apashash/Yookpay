import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, decimal, datetime, uniqueIndex } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const conversionFeeRulesTable = mysqlTable("conversion_fee_rules", {
  id: int("id").autoincrement().primaryKey(),
  pair: varchar("pair", { length: 20 }).notNull(),
  providerFeeRate: decimal("provider_fee_rate", { precision: 6, scale: 4 }).notNull().default("0"),
  yookpayMarginRate: decimal("yookpay_margin_rate", { precision: 6, scale: 4 }).notNull().default("0"),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (table) => [
  uniqueIndex("conversion_fee_rules_pair_uq").on(table.pair),
]);

export const insertConversionFeeRuleSchema = createInsertSchema(conversionFeeRulesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertConversionFeeRule = z.infer<typeof insertConversionFeeRuleSchema>;
export type ConversionFeeRule = typeof conversionFeeRulesTable.$inferSelect;
