import { sql } from "drizzle-orm";
import { datetime, index, int, mysqlTable, varchar } from "drizzle-orm/mysql-core";

export const adminAuditLogsTable = mysqlTable(
  "admin_audit_logs",
  {
    id: int("id").autoincrement().primaryKey(),
    adminUserId: int("admin_user_id").notNull(),
    method: varchar("method", { length: 10 }).notNull(),
    path: varchar("path", { length: 500 }).notNull(),
    statusCode: int("status_code").notNull(),
    requestId: varchar("request_id", { length: 100 }),
    createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  },
  (table) => [
    index("admin_audit_actor_created_idx").on(table.adminUserId, table.createdAt),
    index("admin_audit_created_idx").on(table.createdAt),
  ],
);

export type AdminAuditLog = typeof adminAuditLogsTable.$inferSelect;
