import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetWallets, customFetch } from "@workspace/api-client-react";
import { ArrowLeftRight, Loader2 } from "lucide-react";
import { KycGate } from "@/components/kyc-gate";
import { CountryPicker } from "@/components/country-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/format";
import { COUNTRIES } from "@/lib/countries";

type Wallet = {
  id: number;
  country: string;
  currency: string;
  balance: number | string;
  lockedBalance?: number | string;
};

type DirectQuote = {
  rate: number;
  providerFeeRate: number;
  marginRate: number;
  feeRate: number;
  providerFee: number;
  margin: number;
  feeAmount: number;
  netSourceAmount: number;
  convertedAmount: number;
  sourceAvailableBalance: number;
  destinationWalletExists: boolean;
};

type Props = { onSwitchToUsdt: () => void };

const DIRECT_CURRENCIES = new Set(["XAF", "XOF", "CDF"]);
const countryForCode = (code: string) => COUNTRIES.find((country) => country.code === code);

export function DirectCountryExchange({ onSwitchToUsdt }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: wallets } = useGetWallets();
  const [fromCountry, setFromCountry] = useState("CM");
  const [toCountry, setToCountry] = useState("SN");
  const [amount, setAmount] = useState("16000");
  const [quote, setQuote] = useState<DirectQuote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const walletList = (wallets ?? []) as Wallet[];
  const sourceWallets = useMemo(
    () => walletList.filter((wallet) => wallet.country !== "ZZ" && DIRECT_CURRENCIES.has(wallet.currency)),
    [wallets],
  );
  const sourceWallet = sourceWallets.find((wallet) => wallet.country === fromCountry);
  const fromCurrency = sourceWallet?.currency ?? "";
  const targetCountry = countryForCode(toCountry);
  const toCurrency = targetCountry?.currency ?? "";

  const sourceOptions = useMemo(() => sourceWallets.map((wallet) => {
    const country = countryForCode(wallet.country);
    const available = Math.max(0, Number(wallet.balance) - Number(wallet.lockedBalance ?? 0));
    return {
      code: wallet.country,
      name: country?.name ?? wallet.country,
      flag: country?.flag,
      dialCode: country?.dialCode,
      currency: wallet.currency,
      extraLabel: `Disponible ${formatCurrency(available, wallet.currency)}`,
    };
  }), [sourceWallets]);

  const targetOptions = useMemo(() => COUNTRIES
    .filter((country) => DIRECT_CURRENCIES.has(country.currency))
    .map((country) => ({
      code: country.code,
      name: country.name,
      flag: country.flag,
      dialCode: country.dialCode,
      currency: country.currency,
      extraLabel: walletList.some((wallet) =>
        wallet.country === country.code && wallet.currency === country.currency
      ) ? undefined : "Créé lors de la première conversion",
    })), [walletList]);

  useEffect(() => {
    if (sourceWallets.length === 0) return;
    if (!sourceWallets.some((wallet) => wallet.country === fromCountry)) {
      setFromCountry(sourceWallets[0].country);
    }
  }, [sourceWallets, fromCountry]);

  useEffect(() => {
    if (!targetOptions.length) return;
    if (toCountry === fromCountry || !targetOptions.some((country) => country.code === toCountry)) {
      setToCountry(targetOptions.find((country) => country.code !== fromCountry)?.code ?? targetOptions[0].code);
    }
  }, [targetOptions, fromCountry, toCountry]);

  useEffect(() => {
    const numericAmount = Number(amount);
    if (!fromCountry || !toCountry || fromCountry === toCountry || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setQuote(null);
      setQuoteError("");
      setQuoteLoading(false);
      return;
    }

    let active = true;
    setQuoteLoading(true);
    setQuoteError("");
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          fromCountry,
          toCountry,
          amount: String(numericAmount),
        });
        const data = await customFetch<DirectQuote>(`/api/transactions/conversion-quote?${params.toString()}`);
        if (active) setQuote(data);
      } catch (error) {
        const failure = error as { error?: { message?: string }; message?: string } | null;
        if (active) {
          setQuote(null);
          setQuoteError(failure?.error?.message ?? failure?.message ?? "Taux indisponible");
        }
      } finally {
        if (active) setQuoteLoading(false);
      }
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [amount, fromCountry, toCountry]);

  async function submitExchange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!sourceWallet || !targetCountry || !quote || numericAmount <= 0) return;
    if (numericAmount > quote.sourceAvailableBalance) {
      toast({
        variant: "destructive",
        title: "Solde insuffisant",
        description: `Solde disponible : ${formatCurrency(quote.sourceAvailableBalance, fromCurrency)}.`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await customFetch<{ message: string }>("/api/transactions/direct-exchange", {
        method: "POST",
        body: JSON.stringify({ fromCountry, toCountry, amount: numericAmount }),
      });
      await queryClient.invalidateQueries();
      toast({ title: "Conversion terminée", description: result.message });
      setAmount("");
    } catch (error) {
      const failure = error as { error?: { message?: string }; message?: string } | null;
      const message = failure?.error?.message ?? failure?.message ?? "Erreur lors de la conversion";
      toast({
        variant: "destructive",
        title: "Échec de la conversion",
        description: message.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
      });
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit = Boolean(
    sourceWallet &&
    targetCountry &&
    quote &&
    Number(amount) > 0 &&
    Number(amount) <= quote.sourceAvailableBalance &&
    !quoteLoading &&
    !submitting,
  );

  return (
    <KycGate level="kyc">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">Conversion entre pays</h1>
            <p className="text-sm text-muted-foreground">Convertissez directement entre vos portefeuilles locaux.</p>
          </div>
          <Button type="button" variant="outline" onClick={onSwitchToUsdt}>
            Convertir avec USDT
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Choisir les portefeuilles</CardTitle>
          </CardHeader>
          <CardContent>
            {sourceOptions.length === 0 ? (
              <div className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                Aucun portefeuille XAF, XOF ou CDF n’est disponible pour le moment.
              </div>
            ) : (
              <form onSubmit={submitExchange} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="direct-exchange-source">Pays et portefeuille source</Label>
                    <CountryPicker
                      id="direct-exchange-source"
                      options={sourceOptions}
                      value={fromCountry}
                      onChange={setFromCountry}
                      placeholder="Choisir le pays source"
                      searchPlaceholder="Rechercher un pays"
                      showDialCode={false}
                      aria-label="Pays et portefeuille source"
                      data-testid="select-direct-exchange-source"
                      disabled={submitting}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="direct-exchange-target">Pays de destination</Label>
                    <CountryPicker
                      id="direct-exchange-target"
                      options={targetOptions}
                      value={toCountry}
                      onChange={setToCountry}
                      placeholder="Choisir le pays de destination"
                      searchPlaceholder="Rechercher un pays"
                      showDialCode={false}
                      aria-label="Pays de destination"
                      data-testid="select-direct-exchange-target"
                      disabled={submitting}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 rounded-xl bg-muted/40 px-4 py-3 text-sm font-semibold">
                  <span>{countryForCode(fromCountry)?.flag} {fromCurrency || "—"}</span>
                  <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />
                  <span>{targetCountry?.flag} {toCurrency || "—"}</span>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="direct-exchange-amount">Montant à convertir ({fromCurrency || "devise"})</Label>
                  <Input
                    id="direct-exchange-amount"
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    disabled={submitting}
                    data-testid="input-direct-exchange-amount"
                  />
                  {sourceWallet && (
                    <p className="text-xs text-muted-foreground">
                      Disponible : {formatCurrency(
                        Math.max(0, Number(sourceWallet.balance) - Number(sourceWallet.lockedBalance ?? 0)),
                        fromCurrency,
                      )}
                    </p>
                  )}
                </div>

                {(quoteLoading || quoteError || quote) && (
                  <div className="space-y-2 rounded-xl border bg-muted/20 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Aperçu de la conversion</p>
                    {quoteLoading ? (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Calcul du montant…
                      </div>
                    ) : quoteError ? (
                      <p className="text-sm text-destructive">{quoteError.replace(/^HTTP\s+\d+[^:]*:\s*/i, "")}</p>
                    ) : quote ? (
                      <>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="text-muted-foreground">Taux appliqué</span>
                          <span className="font-mono">1 {fromCurrency} = {quote.rate.toLocaleString("fr-FR", { maximumFractionDigits: 6 })} {toCurrency}</span>
                        </div>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="text-muted-foreground">Frais opérateur / fournisseur ({(quote.providerFeeRate * 100).toFixed(2)} %)</span>
                          <span className="font-mono">{formatCurrency(quote.providerFee, fromCurrency)}</span>
                        </div>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="text-muted-foreground">Marge Ashtech ({(quote.marginRate * 100).toFixed(2)} %)</span>
                          <span className="font-mono">{formatCurrency(quote.margin, fromCurrency)}</span>
                        </div>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="text-muted-foreground">Total des frais ({(quote.feeRate * 100).toFixed(2)} %)</span>
                          <span className="font-mono">{formatCurrency(quote.feeAmount, fromCurrency)}</span>
                        </div>
                        <div className="flex justify-between gap-3 border-t pt-2 text-sm font-semibold">
                          <span>Montant reçu</span>
                          <span className="text-emerald-700 dark:text-emerald-400">{formatCurrency(quote.convertedAmount, toCurrency)}</span>
                        </div>
                        {!quote.destinationWalletExists && (
                          <p className="text-xs text-muted-foreground">
                            Le portefeuille de destination sera créé automatiquement lors de la première conversion.
                          </p>
                        )}
                      </>
                    ) : null}
                  </div>
                )}

                <Button type="submit" className="w-full" disabled={!canSubmit} data-testid="button-direct-exchange">
                  {submitting
                    ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Conversion en cours…</>
                    : `Convertir directement vers ${toCurrency || "le pays choisi"}`}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </KycGate>
  );
}
