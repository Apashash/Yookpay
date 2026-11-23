import { pgTable, serial, varchar, boolean, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const globalOperatorStatusTable = pgTable("global_operator_status", {
  id: serial("id").primaryKey(),
  country: varchar("country", { length: 5 }).notNull(),
  operator: varchar("operator", { length: 30 }).notNull(),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("global_operator_status_uq").on(table.country, table.operator),
]);
