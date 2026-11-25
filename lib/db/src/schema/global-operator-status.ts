import { mysqlTable, int, varchar, boolean, timestamp, uniqueIndex } from "drizzle-orm/mysql-core";

export const globalOperatorStatusTable = mysqlTable("global_operator_status", {
  id: int("id").autoincrement().primaryKey(),
  country: varchar("country", { length: 5 }).notNull(),
  operator: varchar("operator", { length: 30 }).notNull(),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at", { fsp: 6 }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("global_operator_status_uq").on(table.country, table.operator),
]);
