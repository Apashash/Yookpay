import { mysqlTable, int, varchar, timestamp, uniqueIndex } from "drizzle-orm/mysql-core";

export const paymentProviderConfigTable = mysqlTable("payment_provider_config", {
  id: int("id").autoincrement().primaryKey(),
  country: varchar("country", { length: 5 }).notNull(),
  operator: varchar("operator", { length: 30 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  provider: varchar("provider", { length: 20 }).notNull().default("PIXPAY"),
  updatedAt: timestamp("updated_at", { fsp: 6 }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("provider_config_uq").on(table.country, table.operator, table.type),
]);
