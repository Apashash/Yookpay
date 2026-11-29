export interface WalletDisplayItem {
  id: number;
  currency: string;
  balance: number | string;
  lockedBalance?: number | string | null;
  pendingBalance?: number | string | null;
  country: string | null;
}

export function getVisibleWallets<T extends WalletDisplayItem>(
  wallets: T[],
  primaryCountry: string | null,
  showAllWallets = false,
): T[] {
  const displayedWallets = showAllWallets
    ? [...wallets]
    : wallets.filter((wallet) => (
        wallet.country === primaryCountry ||
        Number(wallet.balance) > 0 ||
        Number(wallet.lockedBalance ?? 0) > 0 ||
        Number(wallet.pendingBalance ?? 0) > 0
      ));

  return displayedWallets.sort((a, b) => Number(b.balance) - Number(a.balance));
}
