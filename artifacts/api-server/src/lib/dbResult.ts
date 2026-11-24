/** Returns the number of rows changed by a PostgreSQL query. */
export function affectedRows(result: unknown): number {
  return Number((result as { rowCount?: number | null })?.rowCount ?? 0);
}
