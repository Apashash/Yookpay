import { sql } from "drizzle-orm";
import { int, mysqlTable, text, datetime, varchar, uniqueIndex } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  accountNumber: varchar("account_number", { length: 9 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  country: varchar("country", { length: 2 }),
  role: varchar("role", { length: 20 }).notNull().default("USER"),
  status: varchar("status", { length: 20 }).notNull().default("ACTIVE"),
  webhookUrl: text("webhook_url"),
  webhookSecretVersion: int("webhook_secret_version").notNull().default(0),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
}, (table) => [
  uniqueIndex("users_account_number_uq").on(table.accountNumber),
]);

export const insertUserSchema = createInsertSchema(usersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
