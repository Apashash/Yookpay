import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, decimal, datetime, unique } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const userOperatorFeesTable = mysqlTable("user_operator_fees", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  country: varchar("country", { length: 2 }).notNull(),
  operator: varchar("operator", { length: 20 }).notNull(),
  pixpayDeposit: decimal("pixpay_deposit", { precision: 6, scale: 4 }).notNull(),
  pixpayWithdrawal: decimal("pixpay_withdrawal", { precision: 6, scale: 4 }).notNull(),
  marginDeposit: decimal("margin_deposit", { precision: 6, scale: 4 }).notNull().default("0.015"),
  marginWithdrawal: decimal("margin_withdrawal", { precision: 6, scale: 4 }).notNull().default("0.015"),
  providerDeposit: varchar("provider_deposit", { length: 20 }),
  providerWithdrawal: varchar("provider_withdrawal", { length: 20 }),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (t) => [
  unique("user_operator_fees_uq").on(t.userId, t.country, t.operator),
]);

export const insertUserOperatorFeeSchema = createInsertSchema(userOperatorFeesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUserOperatorFee = z.infer<typeof insertUserOperatorFeeSchema>;
export type UserOperatorFee = typeof userOperatorFeesTable.$inferSelect;
