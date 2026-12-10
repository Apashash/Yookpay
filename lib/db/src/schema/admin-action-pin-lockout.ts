import { sql } from "drizzle-orm";
import { datetime, int, mysqlTable } from "drizzle-orm/mysql-core";

// A single shared row makes the lockout apply across all administrator accounts.
export const adminActionPinLockoutTable = mysqlTable("admin_action_pin_lockout", {
  id: int("id").primaryKey(),
  failedAttempts: int("failed_attempts").notNull().default(0),
  windowStartedAt: datetime("window_started_at", { fsp: 6 }),
  lockedUntil: datetime("locked_until", { fsp: 6 }),
  updatedAt: datetime("updated_at", { fsp: 6 })
    .default(sql`CURRENT_TIMESTAMP(6)`)
    .notNull(),
});

export type AdminActionPinLockout = typeof adminActionPinLockoutTable.$inferSelect;
