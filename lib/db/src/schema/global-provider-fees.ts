import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, decimal, datetime, uniqueIndex, index } from "drizzle-orm/mysql-core";

export const globalProviderFeesTable = mysqlTable("global_provider_fees", {
  id: int("id").autoincrement().primaryKey(),
  country: varchar("country", { length: 5 }).notNull(),
  operator: varchar("operator", { length: 30 }).notNull(),
  provider: varchar("provider", { length: 30 }).notNull(),
  transactionType: varchar("transaction_type", { length: 20 }).notNull(),
  providerFee: decimal("provider_fee", { precision: 6, scale: 4 }).notNull(),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (table) => [
  uniqueIndex("global_provider_fees_route_uq").on(
    table.country,
    table.operator,
    table.provider,
    table.transactionType,
  ),
  index("global_provider_fees_provider_idx").on(table.provider),
]);
