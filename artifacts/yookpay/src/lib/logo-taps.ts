export interface LogoTapState {
  count: number;
  firstAt: number;
  lastAt: number;
  openPanel: boolean;
}

export function recordLogoTap(
  previous: LogoTapState | null,
  role: string | undefined,
  now: number,
): LogoTapState {
  const empty = { count: 0, firstAt: 0, lastAt: 0, openPanel: false };
  if (role !== "ADMIN") return empty;

  const continues = previous !== null && previous.count > 0 &&
    now >= previous.lastAt &&
    now - previous.lastAt <= 700 && now - previous.firstAt <= 2500;
  const count = continues ? previous.count + 1 : 1;
  if (count === 5) return { ...empty, openPanel: true };
  return {
    count,
    firstAt: continues ? previous.firstAt : now,
    lastAt: now,
    openPanel: false,
  };
}
