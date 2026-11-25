import { sql } from "drizzle-orm";
import { mysqlTable, int, text, datetime } from "drizzle-orm/mysql-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const supportLinksTable = mysqlTable("support_links", {
  id: int("id").primaryKey().default(1),
  whatsappUrl: text("whatsapp_url").notNull().default(""),
  facebookUrl: text("facebook_url").notNull().default(""),
  telegramUrl: text("telegram_url").notNull().default(""),
  phoneUrl: text("phone_url").notNull().default(""),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
});

export const insertSupportLinksSchema = createInsertSchema(supportLinksTable).omit({
  updatedAt: true,
});
export type InsertSupportLinks = z.infer<typeof insertSupportLinksSchema>;
export type SupportLinks = typeof supportLinksTable.$inferSelect;
