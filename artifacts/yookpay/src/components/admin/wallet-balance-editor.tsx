import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Pencil, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface Wallet {
  id: number;
  currency: string;
  balance: string;
  country?: string;
}

export function WalletBalanceEditor({
  wallet, userId, onSaved,
}: { wallet: Wallet; userId: number; onSaved: () => void }) {
  const identity = wallet.country && wallet.country !== "ZZ"
    ? `${wallet.country}.${wallet.currency}`
    : wallet.currency;
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(wallet.balance);
  const { toast } = useToast();
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (balance: number) =>
      customFetch(`/api/admin/users/${userId}/wallets/${wallet.currency}`, {
        method: "PUT",
        body: JSON.stringify({ walletId: wallet.id, balance, reason: "Ajustement admin" }),
      }),
    onSuccess: () => {
      toast({ title: `Solde ${identity} mis à jour` });
      setOpen(false);
      onSaved();
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
  });
  const numericValue = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(numericValue) &&
    numericValue >= 0 && numericValue <= Number.MAX_SAFE_INTEGER;
  const error = mutation.error as { data?: { message?: string }; message?: string } | null;
  const [integer, fraction = ""] = wallet.balance.split(".");
  const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const decimals = wallet.currency === "USDT"
    ? fraction.padEnd(4, "0")
    : /[1-9]/.test(fraction) ? fraction : "";
  const displayBalance = groupedInteger + (decimals ? `.${decimals}` : "");

  return (
    <>
      <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_1.75rem] items-center gap-1"
        data-testid={`wallet-row-${wallet.id}`}>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="text-xs font-mono text-muted-foreground" title={identity}>{identity}</span>
          <span className="min-w-0 max-w-full break-all font-semibold tabular-nums" title={`${displayBalance} ${identity}`}>
            {displayBalance}
          </span>
        </div>
        <Button size="icon" variant="ghost"
          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
          aria-label={`Modifier le solde ${identity}`}
          data-testid={`button-edit-wallet-${wallet.id}`}
          onClick={() => { setValue(wallet.balance); mutation.reset(); setOpen(true); }}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </div>
      <Dialog open={open} onOpenChange={(next) => {
        if (!mutation.isPending) setOpen(next);
      }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl max-h-[85dvh] overflow-y-auto">
          <form className="min-w-0 space-y-5" onSubmit={(event) => {
            event.preventDefault();
            if (valid && !mutation.isPending) mutation.mutate(numericValue);
          }}>
            <DialogHeader>
              <DialogTitle>Modifier le solde</DialogTitle>
              <DialogDescription className="break-words">
                Portefeuille {identity}. Le montant saisi remplacera le solde actuel.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-xl bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Solde actuel</p>
              <p className="mt-1 break-all text-lg font-semibold tabular-nums">
                {displayBalance} {wallet.currency}
              </p>
            </div>
            <div className="space-y-2">
              <label htmlFor={`wallet-balance-${wallet.id}`} className="text-sm font-medium">
                Nouveau solde ({wallet.currency})
              </label>
              <Input id={`wallet-balance-${wallet.id}`} type="number" inputMode="decimal"
                min="0" max={Number.MAX_SAFE_INTEGER} step="0.01" required
                className="w-full min-w-0 font-mono" value={value}
                disabled={mutation.isPending} autoFocus
                data-testid="input-wallet-balance"
                onChange={(event) => setValue(event.target.value)} />
            </div>
            {mutation.isError && (
              <p role="alert" className="text-sm text-destructive">
                {error?.data?.message ?? error?.message ?? "Impossible de modifier le solde."}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => setOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={!valid || mutation.isPending} data-testid="button-save-wallet-balance">
                {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
