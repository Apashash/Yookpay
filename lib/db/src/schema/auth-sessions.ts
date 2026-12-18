import { sql } from "drizzle-orm";
import {
  datetime,
  index,
  int,
  mysqlTable,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { usersTable } from "./users";

export const authSessionsTable = mysqlTable(
  "auth_sessions",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    sessionHash: varchar("session_hash", { length: 64 }).notNull(),
    expiresAt: datetime("expires_at", { fsp: 6 }).notNull(),
    createdAt: datetime("created_at", { fsp: 6 })
      .default(sql`CURRENT_TIMESTAMP(6)`)
      .notNull(),
  },
  (table) => [
    uniqueIndex("auth_sessions_session_hash_uq").on(table.sessionHash),
    index("auth_sessions_user_id_idx").on(table.userId),
    index("auth_sessions_expiry_idx").on(table.expiresAt),
  ],
);

export type AuthSession = typeof authSessionsTable.$inferSelect;
