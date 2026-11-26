import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { WalletCardGrid } from "@/components/wallet-card-grid";
import { useAuth } from "@/lib/auth";
import { getVisibleWallets, type WalletDisplayItem } from "@/lib/wallet-display";

export default function Wallets() {
  const { user } = useAuth();
  const { data: wallets = [], isLoading, isError, refetch } = useQuery<WalletDisplayItem[]>({
    queryKey: ["dashboard-wallets"],
    queryFn: () => customFetch<WalletDisplayItem[]>("/api/wallets"),
    refetchInterval: 15_000,
    refetchOnMount: "always",
    staleTime: 0,
  });
  const primaryCountry = (user as { country?: string | null } | null)?.country ?? null;
  const visibleWallets = useMemo(
    () => getVisibleWallets(wallets, primaryCountry),
    [wallets, primaryCountry],
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Mes Wallets</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Consulte tes portefeuilles et tes soldes par devise.
        </p>
      </header>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4" aria-label="Chargement des wallets">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-56 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">Impossible de charger tes wallets.</p>
            <Button type="button" variant="outline" onClick={() => void refetch()} data-testid="button-retry-wallets">
              Réessayer
            </Button>
          </CardContent>
        </Card>
      ) : visibleWallets.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Aucun wallet n’est disponible pour le moment.
          </CardContent>
        </Card>
      ) : (
        <WalletCardGrid wallets={wallets} primaryCountry={primaryCountry} />
      )}
    </div>
  );
}
