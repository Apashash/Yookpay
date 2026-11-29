import { useMemo } from "react";
import { Link } from "wouter";
import { TrendingUp } from "lucide-react";
import { IconTile, WalletIcon } from "@/components/product-icons";
import { formatCurrency } from "@/lib/format";
import { getWalletBalances } from "@/lib/wallet-balances";
import { getVisibleWallets, type WalletDisplayItem } from "@/lib/wallet-display";
import { useLanguage } from "@/components/language-provider";

interface WalletCardGridProps {
  wallets: WalletDisplayItem[];
  primaryCountry: string | null;
  showAllWallets?: boolean;
}

export function WalletCardGrid({
  wallets,
  primaryCountry,
  showAllWallets = false,
}: WalletCardGridProps) {
  const { t } = useLanguage();
  const visibleWallets = useMemo(
    () => getVisibleWallets(wallets, primaryCountry, showAllWallets),
    [wallets, primaryCountry, showAllWallets],
  );
  const walletLabels: Record<string, string> = {
    XAF: t("wallet.region.central"),
    XOF: t("wallet.region.west"),
    CDF: t("wallet.region.central"),
    USDT: "Crypto / USDT",
  };

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {visibleWallets.map((wallet) => {
        const balance = Number(wallet.balance);
        const lockedBalance = Number(wallet.lockedBalance ?? 0);
        const pendingDepositBalance = Number(wallet.pendingBalance ?? 0);
        const { available, pending } = getWalletBalances(
          balance,
          lockedBalance,
          pendingDepositBalance,
        );
        const label = walletLabels[wallet.currency] ??
          (wallet.country ? `${wallet.country} · ${wallet.currency}` : wallet.currency);

        return (
          <Link
            key={wallet.id}
            href={`/wallets/${wallet.id}`}
            aria-label={`Voir les soldes ${wallet.country ? `${wallet.country} ${wallet.currency}` : wallet.currency}`}
            className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            data-testid={`link-wallet-card-${wallet.id}`}
          >
            <div
              className="rounded-2xl border border-primary-border bg-primary p-5 text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              data-testid={`wallet-card-${wallet.country ?? "global"}-${wallet.currency}-${wallet.id}`}
            >
              <IconTile icon={WalletIcon} tone="inverse" className="mb-4" />
              <div className="mb-5 flex items-center justify-between">
                <span className="rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background">
                  {wallet.country ? `${wallet.country} · ${wallet.currency}` : wallet.currency}
                </span>
                <div className="flex items-center gap-1.5">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span className="text-xs text-primary-foreground/70">Actif</span>
                </div>
              </div>
              <div
                className="text-2xl font-semibold tracking-tight tabular-nums"
                data-testid={`text-balance-${wallet.country ?? "global"}-${wallet.currency}-${wallet.id}`}
              >
                {formatCurrency(balance, wallet.currency)}
              </div>
              <p className="mt-1 text-xs text-primary-foreground/70">{label}</p>

              {wallet.currency === "USDT" && lockedBalance > 0 ? (
                <div className="mt-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="opacity-70">Disponible</span>
                    <span className="font-medium">
                      {formatCurrency(available, "USDT")}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-1 text-xs text-primary-foreground/70">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Solde disponible</span>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-primary-foreground/15 pt-3 text-xs">
                <span className="text-primary-foreground/70">Solde en attente</span>
                <span
                  className="font-medium tabular-nums"
                  data-testid={`text-pending-balance-${wallet.country ?? "global"}-${wallet.currency}-${wallet.id}`}
                >
                  {formatCurrency(pending, wallet.currency)}
                </span>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
