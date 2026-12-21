import { sql } from "drizzle-orm";
import {
  boolean,
  datetime,
  index,
  int,
  json,
  mysqlTable,
  varchar,
} from "drizzle-orm/mysql-core";

export type CountryCatalogOperator = {
  code: string;
  name: string;
  sortOrder: number;
};

export const countryOperatorCatalogTable = mysqlTable(
  "country_operator_catalog",
  {
    countryCode: varchar("country_code", { length: 2 }).primaryKey(),
    countryName: varchar("country_name", { length: 120 }).notNull(),
    flag: varchar("flag", { length: 16 }).notNull(),
    dialCode: varchar("dial_code", { length: 8 }).notNull(),
    currency: varchar("currency", { length: 8 }).notNull(),
    minimumAmount: int("minimum_amount").notNull(),
    operators: json("operators").$type<CountryCatalogOperator[]>().notNull(),
    sortOrder: int("sort_order").notNull(),
    active: boolean("is_active").notNull().default(true),
    updatedAt: datetime("updated_at", { fsp: 6 })
      .default(sql`CURRENT_TIMESTAMP(6)`)
      .notNull(),
  },
  (table) => [index("country_operator_catalog_active_order_idx").on(table.active, table.sortOrder)],
);
