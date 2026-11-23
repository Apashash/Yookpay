import { pgTable, serial, varchar, integer, boolean, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const mavianceServicesTable = pgTable("maviance_services", {
  id: serial("id").primaryKey(),
  operator: varchar("operator", { length: 30 }).notNull(),
  country: varchar("country", { length: 5 }),
  currency: varchar("currency", { length: 10 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  serviceId: integer("service_id").notNull().default(0),
  active: boolean("active").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("maviance_services_uq").on(table.operator, table.country, table.currency, table.type),
]);
