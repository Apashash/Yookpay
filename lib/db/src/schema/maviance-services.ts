import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, boolean, text, datetime, uniqueIndex } from "drizzle-orm/mysql-core";

export const mavianceServicesTable = mysqlTable("maviance_services", {
  id: int("id").autoincrement().primaryKey(),
  operator: varchar("operator", { length: 30 }).notNull(),
  country: varchar("country", { length: 5 }),
  currency: varchar("currency", { length: 10 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  serviceId: int("service_id").notNull().default(0),
  active: boolean("active").notNull().default(true),
  notes: text("notes"),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (table) => [
  uniqueIndex("maviance_services_uq").on(table.operator, table.country, table.currency, table.type),
]);
