import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { QueryResultRow } from "pg";
import * as schema from "./schema";

let poolInstance: pg.Pool | null = null;
let dbInstance: ReturnType<typeof drizzle> | null = null;

function getPool(): pg.Pool {
  if (!poolInstance) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured for the Replit PostgreSQL database.");
    }
    poolInstance = new pg.Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
    });
  }
  return poolInstance;
}

function getDb(): ReturnType<typeof drizzle> {
  if (!dbInstance) {
    dbInstance = drizzle(getPool(), { schema });
  }
  return dbInstance;
}

export const pool = new Proxy({} as pg.Pool, {
  get(_target, property) {
    const value = (getPool() as any)[property];
    return typeof value === "function" ? value.bind(getPool()) : value;
  },
});

export const db = new Proxy({} as ReturnType<typeof drizzle>, {
  get(_target, property) {
    const value = (getDb() as any)[property];
    return typeof value === "function" ? value.bind(getDb()) : value;
  },
});

export async function pgQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<{ rows: T[]; insertId: number; affectedRows: number }> {
  const result = await getPool().query<T>(text, params);
  const firstRow = result.rows[0] as Record<string, unknown> | undefined;
  return {
    rows: result.rows,
    insertId: Number(firstRow?.id ?? 0),
    affectedRows: result.rowCount ?? 0,
  };
}

export * from "./schema";
