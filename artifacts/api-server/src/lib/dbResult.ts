/** Returns the changed-row count from PostgreSQL or MySQL query results. */
export function affectedRows(result: unknown): number {
  if (Array.isArray(result)) {
    return affectedRows(result[0]);
  }

  if (!result || typeof result !== "object") {
    return 0;
  }

  const queryResult = result as {
    rowCount?: number | string | null;
    affectedRows?: number | string | null;
  };
  const count = queryResult.rowCount ?? queryResult.affectedRows ?? 0;
  const parsed = Number(count);
  return Number.isFinite(parsed) ? parsed : 0;
}
