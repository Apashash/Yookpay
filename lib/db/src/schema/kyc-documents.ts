import { sql } from "drizzle-orm";
import { mysqlTable, int, mediumtext, text, varchar, datetime } from "drizzle-orm/mysql-core";
import { usersTable } from "./users";

export const kycDocumentsTable = mysqlTable("kyc_documents", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 50 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("PENDING"),
  fileName: varchar("file_name", { length: 255 }),
  fileData: mediumtext("file_data"),
  notes: text("notes"),
  createdAt: datetime("created_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
  updatedAt: datetime("updated_at", { fsp: 6 }).default(sql`CURRENT_TIMESTAMP(6)`).notNull(),
});

export type KycDocument = typeof kycDocumentsTable.$inferSelect;
