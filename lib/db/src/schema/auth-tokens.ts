import { sql } from "drizzle-orm";
import { datetime, index, int, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { usersTable } from "./users";

export const authTokensTable = mysqlTable(
  "auth_tokens",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
    purpose: varchar("purpose", { length: 24 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: datetime("expires_at", { fsp: 6 }).notNull(),
    createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  },
  (table) => [
    uniqueIndex("auth_tokens_token_hash_uq").on(table.tokenHash),
    index("auth_tokens_user_purpose_idx").on(table.userId, table.purpose),
    index("auth_tokens_expiry_idx").on(table.expiresAt),
  ],
);

export type AuthToken = typeof authTokensTable.$inferSelect;
