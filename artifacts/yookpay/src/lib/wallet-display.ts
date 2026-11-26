export interface WalletDisplayItem {
  id: number;
  currency: string;
  balance: number | string;
  lockedBalance?: number | string | null;
  country: string | null;
}

export function getVisibleWallets<T extends WalletDisplayItem>(
  wallets: T[],
  primaryCountry: string | null,
): T[] {
  return wallets
    .filter((wallet) => (
      wallet.country === primaryCountry ||
      Number(wallet.balance) > 0 ||
      Number(wallet.lockedBalance ?? 0) > 0
    ))
    .sort((a, b) => Number(b.balance) - Number(a.balance));
}
