import { sql } from "drizzle-orm";
import { mysqlTable, varchar, decimal, datetime } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usdtRatesTable = mysqlTable("usdt_rates", {
  pair: varchar("pair", { length: 20 }).primaryKey(),
  rate: decimal("rate", { precision: 20, scale: 8 }).notNull().default("0"),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`),
});

export const insertUsdtRateSchema = createInsertSchema(usdtRatesTable);
export type InsertUsdtRate = z.infer<typeof insertUsdtRateSchema>;
export type UsdtRate = typeof usdtRatesTable.$inferSelect;
