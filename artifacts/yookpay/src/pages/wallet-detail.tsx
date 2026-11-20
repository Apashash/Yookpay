import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { ArrowLeft, Clock3, TrendingUp, Wallet as WalletOutline } from "lucide-react";
import { customFetch } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconTile, WalletIcon } from "@/components/product-icons";
import { COUNTRIES } from "@/lib/countries";
import { formatCurrency } from "@/lib/format";
import { getWalletBalances } from "@/lib/wallet-balances";

interface Wallet {
  id: number;
  currency: string;
  balance: number;
  lockedBalance: number;
  country: string;
  updatedAt: string;
}

export default function WalletDetail() {
  const params = useParams<{ id: string }>();
  const walletId = Number(params.id);
  const { data, isLoading, isError } = useQuery<Wallet[]>({
    queryKey: ["wallets"],
    queryFn: () => customFetch<Wallet[]>("/api/wallets"),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const wallet = data?.find((item) => item.id === walletId);
  const country = wallet ? COUNTRIES.find((item) => item.code === wallet.country) : undefined;

  if (isLoading) {
    return <div className="mx-auto max-w-2xl animate-pulse space-y-4" aria-label="Chargement">
      <div className="h-8 w-36 rounded bg-muted" />
      <div className="h-44 rounded-2xl bg-muted" />
    </div>;
  }

  if (!Number.isSafeInteger(walletId) || walletId < 1 || isError || !wallet) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <Button asChild variant="ghost" className="-ml-3">
          <Link href="/dashboard"><ArrowLeft className="mr-2 h-4 w-4" />Retour au tableau de bord</Link>
        </Button>
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          {isError ? "Impossible de charger ce portefeuille." : "Portefeuille introuvable."}
        </CardContent></Card>
      </div>
    );
  }

  const { total, available, pending } = getWalletBalances(
    Number(wallet.balance),
    Number(wallet.lockedBalance),
  );
  const label = wallet.country === "ZZ"
    ? "Portefeuille global"
    : country?.name ?? wallet.country;
  const code = wallet.country && wallet.country !== "ZZ"
    ? `${wallet.country} · ${wallet.currency}`
    : wallet.currency;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Button asChild variant="ghost" className="-ml-3">
        <Link href="/dashboard"><ArrowLeft className="mr-2 h-4 w-4" />Retour aux portefeuilles</Link>
      </Button>

      <section className="rounded-2xl border border-primary/30 bg-primary p-5 text-primary-foreground sm:p-7">
        <IconTile icon={WalletIcon} tone="inverse" className="mb-5" />
        <div className="flex items-center justify-between gap-3">
          <Badge className="border-0 bg-black/10 text-primary-foreground">{code}</Badge>
          <span className="inline-flex items-center gap-1.5 text-xs text-primary-foreground/75">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Actif
          </span>
        </div>
        <p className="mt-5 text-sm text-primary-foreground/70">Solde total</p>
        <h1 className="mt-1 break-words text-3xl font-semibold tracking-tight tabular-nums">
          {formatCurrency(total, wallet.currency)}
        </h1>
        <p className="mt-2 text-sm text-primary-foreground/70">{country?.flag} {label}</p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-start gap-3 p-5">
            <IconTile icon={TrendingUp} size="md" tone="accent" />
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Solde disponible</p>
              <p className="mt-1 break-words text-xl font-semibold tabular-nums">
                {formatCurrency(available, wallet.currency)}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-start gap-3 p-5">
            <IconTile icon={Clock3} size="md" />
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Solde en attente</p>
              <p className="mt-1 break-words text-xl font-semibold tabular-nums">
                {formatCurrency(pending, wallet.currency)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex items-start gap-3 p-5">
          <IconTile icon={WalletOutline} size="sm" />
          <div>
            <p className="text-sm font-medium">Détail du portefeuille</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Les montants réservés ou en cours sont inclus dans le solde total et indiqués séparément.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
