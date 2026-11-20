export function getWalletBalances(balance: number, lockedBalance: number) {
  const total = Number.isFinite(balance) ? Math.max(balance, 0) : 0;
  const locked = Number.isFinite(lockedBalance) ? Math.max(lockedBalance, 0) : 0;
  const pending = Math.min(locked, total);
  return {
    total,
    available: total - pending,
    pending,
  };
}
