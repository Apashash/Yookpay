import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { ChevronDown, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

type ConversionRule = {
  pair: string;
  title: string;
  description: string;
  providerLabel: string;
  providerFeeRate: number;
  yookpayMarginRate: number;
  feeRate: number;
};

type RulesResponse = { conversions: ConversionRule[] };
type RuleDraft = { provider: string; margin: string };

function percent(rate: number) {
  return Number((rate * 100).toFixed(4)).toString();
}

function currencyIcon(currency: string) {
  if (currency === "CDF") return "🇨🇩";
  if (currency === "USDT") return "💵";
  if (currency === "XAF") return "🇨🇲";
  if (currency === "XOF") return "🌍";
  return "🌍";
}

function pairIcons(title: string) {
  const [from, to] = title.split(" → ");
  const icon = (value: string) => {
    if (value.includes("XAF")) return "🇨🇲";
    if (value.includes("XOF")) return "🌍";
    if (value.includes("CDF")) return "🇨🇩";
    if (value.includes("USDT")) return "💵";
    return currencyIcon(value);
  };
  return { from: icon(from ?? ""), to: icon(to ?? "") };
}

export function ConversionFeeSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, RuleDraft>>({});
  const [savingPair, setSavingPair] = useState<string | null>(null);

  const rulesQuery = useQuery({
    queryKey: ["admin-conversion-fees"],
    queryFn: () => customFetch<RulesResponse>("/api/admin/conversion-fees"),
    retry: 1,
  });

  useEffect(() => {
    if (!rulesQuery.data?.conversions || Object.keys(drafts).length > 0) return;
    setDrafts(Object.fromEntries(rulesQuery.data.conversions.map((rule) => [
      rule.pair,
      {
        provider: percent(rule.providerFeeRate),
        margin: percent(rule.yookpayMarginRate),
      },
    ])));
  }, [rulesQuery.data, drafts]);

  async function saveRule(rule: ConversionRule) {
    const draft = drafts[rule.pair];
    const providerFeePercent = Number.parseFloat(draft?.provider ?? "");
    const yookpayMarginPercent = Number.parseFloat(draft?.margin ?? "");
    if (
      !Number.isFinite(providerFeePercent) ||
      !Number.isFinite(yookpayMarginPercent) ||
      providerFeePercent < 0 ||
      providerFeePercent > 100 ||
      yookpayMarginPercent < 0 ||
      yookpayMarginPercent > 100 ||
      providerFeePercent + yookpayMarginPercent >= 100
    ) {
      toast({
        variant: "destructive",
        title: "Valeurs invalides",
        description: "Chaque frais doit être compris entre 0 et 100 % et leur total doit rester inférieur à 100 %.",
      });
      return;
    }

    setSavingPair(rule.pair);
    try {
      await customFetch(`/api/admin/conversion-fees/${encodeURIComponent(rule.pair)}`, {
        method: "PUT",
        body: JSON.stringify({ providerFeePercent, yookpayMarginPercent }),
      });
      setDrafts((current) => ({
        ...current,
        [rule.pair]: { provider: String(providerFeePercent), margin: String(yookpayMarginPercent) },
      }));
      toast({ title: "Frais enregistrés", description: `${rule.title} : ${(providerFeePercent + yookpayMarginPercent).toFixed(2)} % au total.` });
      await queryClient.invalidateQueries({ queryKey: ["admin-conversion-fees"] });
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
    <details className="rounded-xl border bg-card" aria-label="Frais des conversions">
      <summary
        className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4"
        data-testid="summary-conversion-fees"
      >
        <span className="min-w-0">
          <span className="block font-semibold">Frais des conversions</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            Tarifs par route de conversion
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {rulesQuery.data && (
            <span className="text-xs text-muted-foreground">
              {rulesQuery.data.conversions.length} route{rulesQuery.data.conversions.length === 1 ? "" : "s"}
            </span>
          )}
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </span>
      </summary>

      <div className="space-y-4 border-t p-4">
        <p className="text-sm text-muted-foreground">
          Le tarif fournisseur et la marge Ashtech sont partagés par les comptes qui utilisent la même route.
        </p>

        {rulesQuery.isLoading ? (
          <div className="flex min-h-24 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Chargement des frais…
          </div>
        ) : rulesQuery.isError ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border p-5 text-center">
            <p className="text-sm text-muted-foreground">Impossible de charger les frais de conversion.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => rulesQuery.refetch()}>
              Réessayer
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {(rulesQuery.data?.conversions ?? []).map((rule) => {
              const draft = drafts[rule.pair] ?? {
                provider: percent(rule.providerFeeRate),
                margin: percent(rule.yookpayMarginRate),
              };
              const provider = Number.parseFloat(draft.provider) || 0;
              const margin = Number.parseFloat(draft.margin) || 0;
              const icons = pairIcons(rule.title);
              const [fromTitle, toTitle] = rule.title.split(" → ");
              return (
                <details key={rule.pair} className="rounded-xl border bg-card">
                  <summary
                    className="flex cursor-pointer list-none items-center justify-between gap-3 p-4"
                    data-testid={`summary-conversion-rule-${rule.pair.toLowerCase()}`}
                  >
                    <span className="flex min-w-0 flex-wrap items-center gap-1.5 font-semibold">
                      <span className="shrink-0" aria-hidden="true">{icons.from}</span>
                      <span className="break-words text-sm">{fromTitle}</span>
                      <span className="text-muted-foreground">→</span>
                      <span className="shrink-0" aria-hidden="true">{icons.to}</span>
                      <span className="break-words text-sm">{toTitle}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {(provider + margin).toFixed(2)}%
                      </span>
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    </span>
                  </summary>

                  <div className="space-y-3 border-t p-4">
                    <p className="text-sm text-muted-foreground">{rule.description}</p>

                    <div className="space-y-3">
                      <div>
                        <Label htmlFor={`conversion-provider-${rule.pair}`} className="mb-1.5 block text-sm">
                          {rule.providerLabel}
                        </Label>
                        <div className="flex items-center gap-2">
                          <Input
                            id={`conversion-provider-${rule.pair}`}
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={draft.provider}
                            onChange={(event) => setDrafts((current) => ({
                              ...current,
                              [rule.pair]: { ...draft, provider: event.target.value },
                            }))}
                            aria-label={`${rule.providerLabel} pour ${rule.title}`}
                          />
                          <span className="text-sm text-muted-foreground">%</span>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor={`conversion-margin-${rule.pair}`} className="mb-1.5 block text-sm">
                          Marge Ashtech Pay
                        </Label>
                        <div className="flex items-center gap-2">
                          <Input
                            id={`conversion-margin-${rule.pair}`}
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={draft.margin}
                            onChange={(event) => setDrafts((current) => ({
                              ...current,
                              [rule.pair]: { ...draft, margin: event.target.value },
                            }))}
                            aria-label={`Marge Ashtech Pay pour ${rule.title}`}
                          />
                          <span className="text-sm text-muted-foreground">%</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t pt-3 text-sm">
                      <div>
                        <p className="text-muted-foreground">Total prélevé (utilisateur)</p>
                        <p className="text-xs text-muted-foreground">Dont marge Ashtech</p>
                      </div>
                      <div className="text-right font-semibold tabular-nums">
                        <p className="text-emerald-700 dark:text-emerald-400">{(provider + margin).toFixed(2)}%</p>
                        <p className="text-amber-600">{margin.toFixed(2)}%</p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => saveRule(rule)}
                        disabled={savingPair === rule.pair}
                        aria-label={`Enregistrer les frais ${rule.title}`}
                        data-testid={`button-save-conversion-fee-${rule.pair.toLowerCase()}`}
                      >
                        {savingPair === rule.pair
                          ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          : <Save className="mr-2 h-4 w-4" />}
                        Enregistrer
                      </Button>
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </div>
    </details>
  );
}
