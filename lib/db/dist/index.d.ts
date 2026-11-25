import type { QueryResultRow } from "pg";
type DbResult<T> = {
    rows: T[];
    insertId: number;
    affectedRows: number;
    rowCount: number;
};
export declare const pool: import("pg").Pool;
export declare const db: import("drizzle-orm/node-postgres").NodePgDatabase<Record<string, unknown>> & {
    $client: import("pg").Pool;
};
export declare function pgQuery<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<DbResult<T>>;
export * from "./schema";
//# sourceMappingURL=index.d.ts.map