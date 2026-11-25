import { drizzle as drizzlePostgres } from "drizzle-orm/node-postgres";
import { drizzle as drizzleMysql } from "drizzle-orm/mysql2";
import { eq, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import pg from "pg";
import type { QueryResultRow } from "pg";
import mysql from "mysql2/promise";
import * as schema from "./schema";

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

let postgresPool: pg.Pool | null = null;
let mysqlPool: any = null;
type MysqlDatabase = ReturnType<typeof drizzleMysql>;
type AppDatabase = Omit<MysqlDatabase, "execute"> & {
  execute<T = Record<string, unknown>>(query: any, ...args: any[]): Promise<DbRowsResult<T>>;
};
let dbInstance: MysqlDatabase | null = null;

function isMysqlDatabase(): boolean {
  return process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase() === "mysql";
}

function getPostgresPool(): pg.Pool {
  if (!postgresPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured for the Replit PostgreSQL database.");
    }
    postgresPool = new pg.Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
    });
  }
  return postgresPool;
}

function getMysqlPool(): any {
  if (!mysqlPool) {
    const connectionString = process.env.HOSTINGER_MYSQL_DATABASE_URL;
    if (!connectionString) {
      throw new Error("HOSTINGER_MYSQL_DATABASE_URL is required when YOOKPAY_DATABASE_DRIVER=mysql.");
    }
    mysqlPool = mysql.createPool(connectionString);
  }
  return mysqlPool;
}

function getDb(): MysqlDatabase {
  if (!dbInstance) {
    dbInstance = isMysqlDatabase()
      ? drizzleMysql(getMysqlPool(), { schema, mode: "default" })
      : drizzlePostgres(getPostgresPool(), { schema }) as unknown as MysqlDatabase;
  }
  return dbInstance;
}

function normalizeMysqlResult<T>(result: any): DbResult<T> {
  if (Array.isArray(result)) {
    return {
      rows: result as T[],
      insertId: 0,
      affectedRows: result.length,
      rowCount: result.length,
    };
  }
  const affectedRows = Number(result?.affectedRows ?? 0);
  return {
    rows: [],
    insertId: Number(result?.insertId ?? 0),
    affectedRows,
    rowCount: affectedRows,
  };
}

function rewritePostgresSqlForMysql(text: string): {
  sql: string;
  returningColumn: string | null;
} {
  let sql = text;
  let returningColumn: string | null = null;

  sql = sql.replace(
    /\s+RETURNING\s+([A-Za-z_][A-Za-z0-9_]*)\s*;?\s*$/i,
    (_match, column: string) => {
      returningColumn = column;
      return "";
    },
  );

  sql = sql.replace(
    /COALESCE\(([\w.]+),\s*'\{\}'::jsonb\)\s*\|\|\s*(\$\d+|\?)::jsonb/gi,
    "JSON_MERGE_PATCH(COALESCE($1, JSON_OBJECT()), CAST($2 AS JSON))",
  );
  sql = sql.replace(
    /jsonb_set\(\s*COALESCE\(([\w.]+),\s*'\{\}'::jsonb\)\s*,\s*'\{([^}]+)\}'\s*,\s*to_jsonb\((\$\d+|\?)::bigint\)\s*,\s*true\s*\)/gi,
    "JSON_SET(COALESCE($1, JSON_OBJECT()), '$.$2', CAST($3 AS UNSIGNED))",
  );
  sql = sql.replace(
    /([\w.]+)\s*->>\s*'([^']+)'/g,
    "JSON_UNQUOTE(JSON_EXTRACT($1, '$.$2'))",
  );
  sql = sql.replace(
    /([\w.]+)\s*=\s*ANY\((\$\d+|\?)::(?:int|integer)\[\]\)/gi,
    "$1 IN ($2)",
  );
  sql = sql.replace(
    /\((JSON_UNQUOTE\(JSON_EXTRACT\([\s\S]*?\)\))\)::bigint/gi,
    "CAST($1 AS SIGNED)",
  );
  sql = sql.replace(/::(?:jsonb|json|bigint|integer|int|text|numeric)\b/gi, "");
  sql = sql.replace(/\bAS\s+INTEGER\b/gi, "AS SIGNED");
  sql = sql.replace(/INTERVAL\s+'(\d+)\s+hours?'/gi, "INTERVAL $1 HOUR");
  sql = sql.replace(/\bON\s+CONFLICT(?:\s*\([^)]*\))?\s+DO\s+NOTHING\b/gi, "");
  sql = sql.replace(
    /\bON\s+CONFLICT(?:\s*\([^)]*\))?\s+DO\s+UPDATE\s+SET\b/gi,
    "ON DUPLICATE KEY UPDATE",
  );
  sql = sql.replace(/\bEXCLUDED\.([A-Za-z_][A-Za-z0-9_]*)/gi, "VALUES($1)");
  sql = sql.replace(
    /\bINSERT\s+INTO\b/i,
    (match) => (/\bON\s+CONFLICT\b/i.test(text) && /\bDO\s+NOTHING\b/i.test(text)
      ? match.replace(/\bINSERT\b/i, "INSERT IGNORE")
      : match),
  );
  sql = sql.replace(/"([A-Za-z_][A-Za-z0-9_]*)"/g, "`$1`");

  return { sql, returningColumn };
}

function bindPostgresPlaceholders(text: string, params: unknown[]): {
  sql: string;
  params: unknown[];
} {
  let sql = "";
  const values: unknown[] = [];
  let quote: "'" | "\"" | "`" | null = null;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote) {
      sql += character;
      if (character === quote) {
        if (text[index + 1] === quote) {
          sql += text[index + 1];
          index += 1;
        } else {
          quote = null;
        }
      } else if (character === "\\" && index + 1 < text.length) {
        sql += text[index + 1];
        index += 1;
      }
      continue;
    }

    if (character === "'" || character === "\"" || character === "`") {
      quote = character;
      sql += character;
      continue;
    }

    if (character === "$" && /\d/.test(text[index + 1] ?? "")) {
      let end = index + 1;
      while (/\d/.test(text[end] ?? "")) end += 1;
      const parameterIndex = Number(text.slice(index + 1, end)) - 1;
      if (parameterIndex < 0 || parameterIndex >= params.length) {
        throw new Error(`SQL references missing parameter $${parameterIndex + 1}.`);
      }
      sql += "?";
      values.push(params[parameterIndex]);
      index = end - 1;
      continue;
    }

    sql += character;
  }

  return { sql, params: values };
}

function makeMysqlSqlFragment(text: string, params: unknown[]): SQL {
  const parts: SQL[] = [];
  let quote: "'" | "\"" | "`" | null = null;
  let fragmentStart = 0;
  let parameterIndex = 0;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote) {
      if (character === quote) {
        if (text[index + 1] === quote) {
          index += 1;
        } else {
          quote = null;
        }
      } else if (character === "\\" && index + 1 < text.length) {
        index += 1;
      }
      continue;
    }
    if (character === "'" || character === "\"" || character === "`") {
      quote = character;
      continue;
    }
    if (character === "?") {
      if (parameterIndex >= params.length) {
        throw new Error("MySQL SQL references more placeholders than supplied values.");
      }
      parts.push(sql.raw(text.slice(fragmentStart, index)));
      parts.push(sql`${sql.param(params[parameterIndex])}`);
      parameterIndex += 1;
      fragmentStart = index + 1;
    }
  }

  if (parameterIndex !== params.length) {
    throw new Error("MySQL SQL received unused parameter values.");
  }
  parts.push(sql.raw(text.slice(fragmentStart)));
  return sql.join(parts);
}

async function executeStatement(executor: any, query: any, args: any[] = []): Promise<any> {
  if (!isMysqlDatabase() || !query || typeof query.toQuery !== "function") {
    const result = await executor.execute(query, ...args);
    return isMysqlDatabase() ? normalizeMysqlResult(result) : result;
  }

  const dialect = (getDb() as any).dialect;
  const compiled = dialect.sqlToQuery(query);
  const rewritten = rewritePostgresSqlForMysql(compiled.sql);
  const fragment = makeMysqlSqlFragment(rewritten.sql, compiled.params);
  const rawResult = await executor.execute(fragment);
  const result = normalizeMysqlResult(rawResult);

  if (rewritten.returningColumn && result.insertId > 0) {
    result.rows = [{ [rewritten.returningColumn]: result.insertId }];
    result.rowCount = 1;
  }

  return result;
}

async function queryMysql<T>(
  connection: any,
  text: string,
  params: unknown[] = [],
): Promise<DbResult<T>> {
  const rewritten = rewritePostgresSqlForMysql(text);
  const bound = bindPostgresPlaceholders(rewritten.sql, params);
  const [rawResult] = await connection.query(bound.sql, bound.params);
  const result = normalizeMysqlResult<T>(rawResult);

  if (rewritten.returningColumn && result.insertId > 0) {
    result.rows = [{ [rewritten.returningColumn]: result.insertId } as T];
    result.rowCount = 1;
  }

  return result;
}

function wrapMysqlConnection(connection: any) {
  return {
    query: <T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) =>
      queryMysql<T>(connection, text, params),
    release: () => connection.release(),
  };
}

export const pool = new Proxy({} as pg.Pool, {
  get(_target, property) {
    if (property === "query") {
      return <T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) =>
        isMysqlDatabase()
          ? queryMysql<T>(getMysqlPool(), text, params)
          : getPostgresPool().query<T>(text, params);
    }
    if (property === "connect") {
      return async () => isMysqlDatabase()
        ? wrapMysqlConnection(await getMysqlPool().getConnection()) as unknown as pg.PoolClient
        : getPostgresPool().connect();
    }
    const activePool = isMysqlDatabase() ? getMysqlPool() : getPostgresPool();
    const value = activePool[property as keyof typeof activePool];
    return typeof value === "function" ? value.bind(activePool) : value;
  },
});

export const db = new Proxy({} as AppDatabase, {
  get(_target, property) {
    if (property === "execute") {
      return (query: any, ...args: any[]) => executeStatement(getDb(), query, args);
    }
    if (property === "transaction") {
      return (callback: (tx: any) => any, ...args: any[]) =>
        (getDb() as any).transaction(
          (tx: any) => callback(wrapExecutor(tx)),
          ...args,
        );
    }
    const value = (getDb() as any)[property];
    return typeof value === "function" ? value.bind(getDb()) : value;
  },
});

function wrapExecutor(executor: any): any {
  return new Proxy(executor, {
    get(target, property) {
      if (property === "execute") {
        return (query: any, ...args: any[]) => executeStatement(target, query, args);
      }
      const value = target[property];
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export async function pgQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<DbResult<T>> {
  if (isMysqlDatabase()) {
    return queryMysql<T>(getMysqlPool(), text, params);
  }
  const result = await getPostgresPool().query<T>(text, params);
  const firstRow = result.rows[0] as Record<string, unknown> | undefined;
  return {
    rows: result.rows,
    insertId: Number(firstRow?.id ?? 0),
    affectedRows: result.rowCount ?? 0,
    rowCount: result.rowCount ?? 0,
  };
}

export async function insertAndSelect<T>(
  executor: any,
  table: any,
  values: Record<string, unknown>,
): Promise<T> {
  let row: T | undefined;

  if (isMysqlDatabase()) {
    const [inserted] = await executor.insert(table).values(values).$returningId();
    if (inserted?.id == null) {
      throw new Error("MySQL insert completed without returning an auto-increment ID.");
    }
    [row] = await executor
      .select()
      .from(table)
      .where(eq(table.id, inserted.id))
      .limit(1);
  } else {
    [row] = await executor.insert(table).values(values).returning();
  }

  if (!row) {
    throw new Error("Insert succeeded without returning the inserted row.");
  }
  return row;
}

export async function insertIfAbsent(
  executor: any,
  table: any,
  values: Record<string, unknown>,
  conflictTarget: any,
): Promise<boolean> {
  if (isMysqlDatabase()) {
    const result = await executor.insert(table).values(values).ignore();
    const metadata = Array.isArray(result) ? result[0] : result;
    return Number(metadata?.affectedRows ?? 0) > 0;
  }

  const rows = await executor
    .insert(table)
    .values(values)
    .onConflictDoNothing({ target: conflictTarget })
    .returning();
  return rows.length > 0;
}

export * from "./schema";
