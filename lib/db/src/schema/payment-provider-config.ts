import { pgTable, serial, varchar, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const paymentProviderConfigTable = pgTable("payment_provider_config", {
  id: serial("id").primaryKey(),
  country: varchar("country", { length: 5 }).notNull(),
  operator: varchar("operator", { length: 30 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  provider: varchar("provider", { length: 20 }).notNull().default("PIXPAY"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("provider_config_uq").on(table.country, table.operator, table.type),
]);
