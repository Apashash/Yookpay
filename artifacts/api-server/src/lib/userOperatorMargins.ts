export function parseUserOperatorMargin(
  value: string | number | null | undefined,
): number | null {
  if (value === null || value === undefined || value === "") return null;
  const margin = Number(value);
  return Number.isFinite(margin) ? margin : null;
}

export function resolveUserOperatorMargin(
  override: string | number | null | undefined,
  fallback: number,
): number {
  return parseUserOperatorMargin(override) ?? fallback;
}
