export function getWalletBalances(
  balance: number,
  lockedBalance: number,
  pendingDepositBalance = 0,
) {
  const total = Number.isFinite(balance) ? Math.max(balance, 0) : 0;
  const locked = Number.isFinite(lockedBalance) ? Math.max(lockedBalance, 0) : 0;
  const lockedPending = Math.min(locked, total);
  const depositPending = Number.isFinite(pendingDepositBalance)
    ? Math.max(pendingDepositBalance, 0)
    : 0;
  return {
    total,
    available: total - lockedPending,
    pending: lockedPending + depositPending,
  };
}
