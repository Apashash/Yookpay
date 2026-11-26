import { sql } from "drizzle-orm";
import { mysqlTable, int, text, varchar, boolean, datetime } from "drizzle-orm/mysql-core";
import { usersTable } from "./users";

export const apiKeysTable = mysqlTable("api_keys", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  keyHash: text("key_hash").notNull(),
  keyPrefix: varchar("key_prefix", { length: 20 }).notNull(),
  name: varchar("name", { length: 100 }).notNull().default("Clé principale"),
  keyType: varchar("key_type", { length: 10 }).notNull().default("payin"),
  active: boolean("active").notNull().default(true),
  lastUsedAt: datetime("last_used_at", { fsp: 6 }),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
});

export type ApiKey = typeof apiKeysTable.$inferSelect;
