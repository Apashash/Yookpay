import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, text, datetime } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { transactionsTable } from "./transactions";

export const notificationsTable = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 30 }).notNull().default("SYSTEM"),
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body").notNull().default(""),
  transactionId: int("transaction_id").references(() => transactionsTable.id, { onDelete: "set null" }),
  readAt: datetime("read_at", { fsp: 6 }),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
});

export const insertNotificationSchema = createInsertSchema(notificationsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notificationsTable.$inferSelect;
