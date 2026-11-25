import { sql } from "drizzle-orm";
import { mysqlTable, int, varchar, text, decimal, boolean, datetime } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const paymentLinksTable = mysqlTable("payment_links", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  token: varchar("token", { length: 32 }).notNull().unique(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  photoData: text("photo_data"),
  priceType: varchar("price_type", { length: 10 }).notNull().default("FREE"),
  priceAmount: decimal("price_amount", { precision: 12, scale: 2 }),
  currency: varchar("currency", { length: 10 }),
  countries: text("countries").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  clickCount: int("click_count").notNull().default(0),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
});

export const insertPaymentLinkSchema = createInsertSchema(paymentLinksTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertPaymentLink = z.infer<typeof insertPaymentLinkSchema>;
export type PaymentLink = typeof paymentLinksTable.$inferSelect;
