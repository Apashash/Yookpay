import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, boolean, datetime, uniqueIndex } from "drizzle-orm/mysql-core";

export const globalOperatorStatusTable = mysqlTable("global_operator_status", {
  id: int("id").autoincrement().primaryKey(),
  country: varchar("country", { length: 5 }).notNull(),
  operator: varchar("operator", { length: 30 }).notNull(),
  active: boolean("active").notNull().default(true),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (table) => [
  uniqueIndex("global_operator_status_uq").on(table.country, table.operator),
]);
