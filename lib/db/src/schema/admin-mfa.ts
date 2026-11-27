import { sql } from "drizzle-orm";
import { datetime, mysqlTable, text, int } from "drizzle-orm/mysql-core";
import { usersTable } from "./users";

export const adminMfaTable = mysqlTable("admin_mfa", {
  userId: int("user_id").primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  secretEncrypted: text("secret_encrypted"),
  enabledAt: datetime("enabled_at", { fsp: 6 }),
  recoveryCodes: text("recovery_codes"),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
});

export type AdminMfa = typeof adminMfaTable.$inferSelect;
