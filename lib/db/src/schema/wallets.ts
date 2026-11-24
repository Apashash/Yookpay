import { pgTable, serial, integer, numeric, varchar, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const walletsTable = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  currency: varchar("currency", { length: 10 }).notNull(),
  balance: numeric("balance", { precision: 18, scale: 2 }).notNull().default("0"),
  lockedBalance: numeric("locked_balance", { precision: 18, scale: 2 }).notNull().default("0"),
  country: varchar("country", { length: 10 }).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("wallets_user_currency_country_uq").on(table.userId, table.currency, table.country),
]);

export const insertWalletSchema = createInsertSchema(walletsTable).omit({
  id: true,
  updatedAt: true,
});
export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type Wallet = typeof walletsTable.$inferSelect;
