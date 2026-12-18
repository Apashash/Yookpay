import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, datetime, unique } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const userOperatorProviderOverridesTable = mysqlTable("user_operator_provider_overrides", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  country: varchar("country", { length: 2 }).notNull(),
  operator: varchar("operator", { length: 20 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  provider: varchar("provider", { length: 20 }).notNull(),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (t) => [
  unique("user_operator_provider_override_uq").on(t.userId, t.country, t.operator, t.type),
]);

export const insertUserOperatorProviderOverrideSchema = createInsertSchema(userOperatorProviderOverridesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUserOperatorProviderOverride = z.infer<typeof insertUserOperatorProviderOverrideSchema>;
export type UserOperatorProviderOverride = typeof userOperatorProviderOverridesTable.$inferSelect;
