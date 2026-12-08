import { drizzle as drizzleMysql } from "drizzle-orm/mysql2";
import type { QueryResultRow } from "pg";
type DbResult<T> = {
    rows: T[];
    insertId: number;
    affectedRows: number;
    rowCount: number;
};
type DbRowsResult<T> = {
    rows: T[];
    insertId?: number;
    affectedRows?: number;
    rowCount?: number;
};
type MysqlDatabase = ReturnType<typeof drizzleMysql>;
type AppDatabase = Omit<MysqlDatabase, "execute"> & {
    execute<T = Record<string, unknown>>(query: any, ...args: any[]): Promise<DbRowsResult<T>>;
};
export declare function rewritePostgresSqlForMysql(text: string): {
    sql: string;
    returningColumn: string | null;
};
export declare const pool: import("pg").Pool;
export declare const db: AppDatabase;
export declare function pgQuery<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<DbResult<T>>;
export declare function insertAndSelect<T>(executor: any, table: any, values: Record<string, unknown>): Promise<T>;
export declare function insertIfAbsent(executor: any, table: any, values: Record<string, unknown>, conflictTarget: any): Promise<boolean>;
export declare function migratePostgresToHostinger(): Promise<{
    totalRows: number;
    tableCounts: Record<string, number>;
}>;
export declare function refreshPostgresToHostinger(): Promise<{
    totalRows: number;
    tableCounts: Record<string, number>;
}>;
export * from "./schema";
//# sourceMappingURL=index.d.ts.map