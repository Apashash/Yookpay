import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { ChevronDown, Loader2, RotateCw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

const PAIRS = [
  { key: "USDT_XAF", label: "1 USDT = ? XAF", hint: "Ex. : 620" },
  { key: "XAF_USDT", label: "1 XAF = ? USDT", hint: "Ex. : 0,001667" },
  { key: "USDT_XOF", label: "1 USDT = ? XOF", hint: "Ex. : 620" },
  { key: "XOF_USDT", label: "1 XOF = ? USDT", hint: "Ex. : 0,001667" },
  { key: "USDT_CDF", label: "1 USDT = ? CDF", hint: "Ex. : 2 850" },
  { key: "CDF_USDT", label: "1 CDF = ? USDT", hint: "Ex. : 0,000351" },
  { key: "USDT_GMD", label: "1 USDT = ? GMD", hint: "0 = taux marché" },
  { key: "GMD_USDT", label: "1 GMD = ? USDT", hint: "0 = taux marché" },
  { key: "USDT_GNF", label: "1 USDT = ? GNF", hint: "0 = taux marché" },
  { key: "GNF_USDT", label: "1 GNF = ? USDT", hint: "0 = taux marché" },
] as const;

const EXCHANGE_FEE_KEY = "EXCHANGE_FEE";
const EXCHANGE_MINIMUM_XAF_KEY = "EXCHANGE_MIN_XAF";

interface UsdtRatesResponse {
  rates: Record<string, number>;
}

export function UsdtRateSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [rateInputs, setRateInputs] = useState<Record<string, string>>({});
  const [savingPair, setSavingPair] = useState<string | null>(null);

  const ratesQuery = useQuery({
    queryKey: ["admin-usdt-rates"],
    queryFn: () => customFetch<UsdtRatesResponse>("/api/admin/usdt-rates"),
    retry: 1,
  });

  useEffect(() => {
    if (!ratesQuery.data?.rates) return;
    const inputs: Record<string, string> = {};
    for (const [key, value] of Object.entries(ratesQuery.data.rates)) {
      inputs[key] = value > 0
        ? key === EXCHANGE_FEE_KEY ? String(Number((value * 100).toFixed(4))) : String(value)
        : "";
    }
    setRateInputs((previous) => Object.values(previous).some((value) => value !== "") ? previous : inputs);
  }, [ratesQuery.data]);

  async function saveRate(pair: string, overrideValue?: number) {
    const rate = overrideValue ?? (Number.parseFloat(rateInputs[pair] ?? "0") || 0);
    setSavingPair(pair);
    try {
      await customFetch(`/api/admin/usdt-rates/${pair}`, {
        method: "PUT",
        body: JSON.stringify({ rate }),
      });
      toast({
        title: pair === EXCHANGE_MINIMUM_XAF_KEY ? "Minimum d’échange mis à jour" : "Taux mis à jour",
        description: pair === EXCHANGE_MINIMUM_XAF_KEY
          ? `${rate.toLocaleString("fr-FR")} XAF`
          : `${pair} : ${rate > 0 ? rate : "taux marché"}`,
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-usdt-rates"] });
    } catch (error) {
      const failure = error as { error?: { message?: string }; message?: string } | null;
      const message = failure?.error?.message ?? failure?.message ?? "Erreur";
      toast({
        variant: "destructive",
        title: "Échec de l’enregistrement",
        description: message.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
      });
    } finally {
      setSavingPair(null);
    }
  }

  return (
    <details className="mt-4 rounded-xl border p-3" aria-label="Taux et frais d’échange USDT">
      <summary
        className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold"
        data-testid="summary-usdt-rates"
      >
        <span>Taux et frais d’échange</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </summary>
      <div className="mt-4 space-y-4 border-t pt-4">
        <p className="text-sm text-muted-foreground">
          Un taux à 0 utilise le marché. La grille des frais de conversion prévaut sur le tarif global pour les routes qu’elle couvre.
        </p>

        {ratesQuery.isLoading ? (
          <div className="flex min-h-24 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Chargement des taux…
          </div>
        ) : ratesQuery.isError ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border p-5 text-center">
            <p className="text-sm text-muted-foreground">Impossible de charger les taux d’échange.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => ratesQuery.refetch()} data-testid="button-retry-usdt-rates">
              <RotateCw className="mr-2 h-4 w-4" />
              Réessayer
            </Button>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-3">
              <Label htmlFor="input-usdt-exchange-fee" className="mb-2 block text-sm font-semibold">
                Frais d’échange ({ratesQuery.data?.rates[EXCHANGE_FEE_KEY]
                  ? `${(ratesQuery.data.rates[EXCHANGE_FEE_KEY] * 100).toFixed(2)} %`
                  : "2 % par défaut"})
              </Label>
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    id="input-usdt-exchange-fee"
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    placeholder="Ex. : 2 pour 2 %"
                    value={rateInputs[EXCHANGE_FEE_KEY] ?? ""}
                    onChange={(event) => setRateInputs((previous) => ({ ...previous, [EXCHANGE_FEE_KEY]: event.target.value }))}
                    data-testid="input-usdt-exchange-fee"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Enregistrer les frais d’échange USDT"
                  onClick={() => saveRate(EXCHANGE_FEE_KEY, (Number.parseFloat(rateInputs[EXCHANGE_FEE_KEY] ?? "0") || 0) / 100)}
                  disabled={savingPair === EXCHANGE_FEE_KEY}
                  data-testid="button-save-usdt-exchange-fee"
                >
                  {savingPair === EXCHANGE_FEE_KEY
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <Save className="h-4 w-4" />}
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Entrez 2 pour 2 %, 1,5 pour 1,5 %. Ce tarif sert de repli aux conversions USDT non couvertes par la grille.
              </p>
            </div>

            <div className="rounded-xl border border-border p-3">
              <Label htmlFor="input-usdt-exchange-minimum" className="mb-2 block text-sm font-semibold">
                Montant minimum de conversion (référence XAF)
              </Label>
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    id="input-usdt-exchange-minimum"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Ex. : 16 000"
                    value={rateInputs[EXCHANGE_MINIMUM_XAF_KEY] ?? ""}
                    onChange={(event) => setRateInputs((previous) => ({
                      ...previous,
                      [EXCHANGE_MINIMUM_XAF_KEY]: event.target.value,
                    }))}
                    data-testid="input-usdt-exchange-minimum"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Enregistrer le montant minimum d’échange"
                  onClick={() => saveRate(EXCHANGE_MINIMUM_XAF_KEY)}
                  disabled={savingPair === EXCHANGE_MINIMUM_XAF_KEY}
                  data-testid="button-save-usdt-exchange-minimum"
                >
                  {savingPair === EXCHANGE_MINIMUM_XAF_KEY
                    ? <Loader2 className="h-4 w-4 animate-spin" />
                    : <Save className="h-4 w-4" />}
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Définissez le seuil en XAF. Il s’applique aux conversions directes et USDT ; les autres devises utilisent le taux configuré ou celui du marché.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PAIRS.map(({ key, label, hint }) => (
                <div key={key} className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <Label htmlFor={`input-rate-${key}`} className="mb-1 block text-xs text-muted-foreground">
                      {label}
                    </Label>
                    <Input
                      id={`input-rate-${key}`}
                      type="number"
                      step="any"
                      placeholder={hint}
                      value={rateInputs[key] ?? ""}
                      onChange={(event) => setRateInputs((previous) => ({ ...previous, [key]: event.target.value }))}
                      data-testid={`input-rate-${key.toLowerCase()}`}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Enregistrer le taux ${label}`}
                    onClick={() => saveRate(key)}
                    disabled={savingPair === key}
                    data-testid={`button-save-rate-${key.toLowerCase()}`}
                  >
                    {savingPair === key
                      ? <Loader2 className="h-4 w-4 animate-spin" />
                      : <Save className="h-4 w-4" />}
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2" aria-label="Taux enregistrés">
              {PAIRS.map(({ key }) => {
                const rate = ratesQuery.data?.rates[key] ?? 0;
                return (
                  <span key={key} className="rounded bg-muted px-2 py-1 font-mono text-xs" data-testid={`text-current-rate-${key.toLowerCase()}`}>
                    {key}: <span className={rate > 0 ? "font-semibold text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>
                      {rate > 0 ? rate : "marché"}
                    </span>
                  </span>
                );
              })}
            </div>
          </>
        )}
      </div>
    </details>
  );
}
