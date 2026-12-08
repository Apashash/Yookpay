import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Pencil, Loader2, Equal, Plus, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  amountToCents, applyBalanceOperation, centsToAmount, type BalanceOperation,
} from "@/lib/balance-operation";

function formatBalance(value: string, currency: string) {
  const cents = amountToCents(value);
  if (cents === null) return `${value} ${currency}`;
  const [whole, fraction] = centsToAmount(cents).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const minimumDecimals = currency === "USDT" ? 4 : 2;
  const decimals = fraction.padEnd(minimumDecimals, "0");
  return `${grouped}.${decimals} ${currency}`;
}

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
  const [operation, setOperation] = useState<BalanceOperation>("SET");
  const { toast } = useToast();
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (payload: { balance: string; operation: BalanceOperation }) =>
      customFetch(`/api/admin/users/${userId}/wallets/${wallet.currency}`, {
        method: "PUT",
        body: JSON.stringify({
          walletId: wallet.id,
          balance: payload.balance,
          operation: payload.operation,
          reason: "Ajustement admin",
        }),
      }),
    onSuccess: () => {
      toast({ title: `Solde ${identity} mis à jour` });
      setOpen(false);
      onSaved();
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["admin-stats"] });
    },
  });
  const resultBalance = applyBalanceOperation(wallet.balance, value, operation);
  const valid = resultBalance !== null;
  const operationOptions: Array<{
    value: BalanceOperation;
    label: string;
    icon: typeof Equal;
  }> = [
    { value: "SET", label: "Remplacer", icon: Equal },
    { value: "ADD", label: "Ajouter", icon: Plus },
    { value: "SUBTRACT", label: "Réduire", icon: Minus },
  ];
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
          onClick={() => {
            setValue(wallet.balance);
            setOperation("SET");
            mutation.reset();
            setOpen(true);
          }}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      </div>
      <Dialog open={open} onOpenChange={(next) => {
        if (!mutation.isPending) setOpen(next);
      }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl max-h-[85dvh] overflow-y-auto">
          <form className="min-w-0 space-y-5" onSubmit={(event) => {
            event.preventDefault();
            if (resultBalance && !mutation.isPending) {
              mutation.mutate({ balance: value, operation });
            }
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
              <p className="text-sm font-medium">Action sur le solde</p>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Action sur le solde">
                {operationOptions.map(({ value: nextOperation, label, icon: Icon }) => (
                  <Button
                    key={nextOperation}
                    type="button"
                    size="sm"
                    variant={operation === nextOperation ? "default" : "outline"}
                    className="h-9 min-h-9 min-w-0 flex-row gap-1 whitespace-nowrap px-1.5 py-1 text-[10px] leading-none sm:text-xs"
                    aria-pressed={operation === nextOperation}
                    data-testid={`button-wallet-operation-${nextOperation.toLowerCase()}`}
                    disabled={mutation.isPending}
                    onClick={() => {
                      setOperation(nextOperation);
                      setValue(nextOperation === "SET" ? wallet.balance : "0.00");
                      mutation.reset();
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor={`wallet-balance-${wallet.id}`} className="text-sm font-medium">
                {operation === "SET" ? "Nouveau solde" : operation === "ADD" ? "Montant à ajouter" : "Montant à réduire"} ({wallet.currency})
              </label>
              <Input id={`wallet-balance-${wallet.id}`} type="number" inputMode="decimal"
                min="0" max="9999999999999999.99" step="0.01" required
                className="w-full min-w-0 font-mono" value={value}
                disabled={mutation.isPending} autoFocus
                data-testid="input-wallet-balance"
                onChange={(event) => setValue(event.target.value)} />
            </div>
            <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3">
              <span className="text-sm text-muted-foreground">Solde après l’opération</span>
              <span className={`max-w-[60%] break-all text-right font-semibold tabular-nums ${valid ? "text-foreground" : "text-destructive"}`}>
                {resultBalance
                  ? formatBalance(resultBalance, wallet.currency)
                  : operation === "SUBTRACT" && value.trim() !== ""
                    ? "Le montant dépasse le solde disponible"
                    : "Montant invalide ou trop élevé"}
              </span>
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
