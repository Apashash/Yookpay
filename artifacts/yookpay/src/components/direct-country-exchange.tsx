import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetWallets, customFetch } from "@workspace/api-client-react";
import { ArrowLeftRight, CheckCircle2, Loader2 } from "lucide-react";
import { KycGate } from "@/components/kyc-gate";
import { CountryPicker } from "@/components/country-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  minimumAmount: number;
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

type ExchangeStatus = {
  kind: "processing" | "success";
  sourceAmount: number;
  sourceCurrency: string;
  destinationAmount: number;
  destinationCurrency: string;
};

const DIRECT_CURRENCIES = new Set(["XAF", "XOF", "CDF", "USDT"]);
const CFA_CURRENCIES = new Set(["XAF", "XOF"]);
const USDT_WALLET_COUNTRY = { code: "ZZ", name: "Portefeuille USDT", currency: "USDT" } as const;
const countryForCode = (code: string) => COUNTRIES.find((country) => country.code === code);
const walletNameForCountry = (code: string) =>
  code === USDT_WALLET_COUNTRY.code ? USDT_WALLET_COUNTRY.name : countryForCode(code)?.name ?? code;
const formatPercentage = (rate: number) =>
  `${(rate * 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
const formatExchangeAmount = (amount: number, currency: string) =>
  `${amount.toLocaleString("fr-FR", {
    minimumFractionDigits: currency === "USDT" ? 2 : 0,
    maximumFractionDigits: currency === "USDT" ? 2 : 0,
  })} ${currency}`;

function supportsDirectExchange(fromCurrency: string, toCurrency: string) {
  if (CFA_CURRENCIES.has(fromCurrency) && CFA_CURRENCIES.has(toCurrency)) return true;
  if (fromCurrency === "CDF" && CFA_CURRENCIES.has(toCurrency)) return true;
  if (CFA_CURRENCIES.has(fromCurrency) && toCurrency === "CDF") return true;
  if ((CFA_CURRENCIES.has(fromCurrency) || fromCurrency === "CDF") && toCurrency === "USDT") return true;
  return fromCurrency === "USDT" && (CFA_CURRENCIES.has(toCurrency) || toCurrency === "CDF");
}

function UsdtWalletIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#26A17B] text-xs font-bold text-white ${className}`}
      aria-hidden="true"
    >
      ₮
    </span>
  );
}

function WalletMark({ countryCode }: { countryCode: string }) {
  if (countryCode === USDT_WALLET_COUNTRY.code) {
    return <UsdtWalletIcon className="h-5 w-5" />;
  }
  return <span className="shrink-0">{countryForCode(countryCode)?.flag}</span>;
}

export function DirectCountryExchange() {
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
  const [exchangeStatus, setExchangeStatus] = useState<ExchangeStatus | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const submissionLock = useRef(false);

  const walletList = useMemo(() => (wallets ?? []) as Wallet[], [wallets]);
  const sourceWallets = useMemo(
    () => walletList.filter((wallet) =>
      DIRECT_CURRENCIES.has(wallet.currency) &&
      (wallet.currency === "USDT" ? wallet.country === USDT_WALLET_COUNTRY.code : wallet.country !== USDT_WALLET_COUNTRY.code)
    ),
    [walletList],
  );
  const fiatSourceWallets = useMemo(
    () => sourceWallets.filter((wallet) => wallet.currency !== "USDT"),
    [sourceWallets],
  );
  const usdtSourceWallet = sourceWallets.find((wallet) => wallet.currency === "USDT");
  const sourceWallet = fromCountry === USDT_WALLET_COUNTRY.code
    ? usdtSourceWallet
    : fiatSourceWallets.find((wallet) => wallet.country === fromCountry);
  const fromCurrency = sourceWallet?.currency ?? "";
  const targetCountry = toCountry === USDT_WALLET_COUNTRY.code
    ? USDT_WALLET_COUNTRY
    : countryForCode(toCountry);
  const toCurrency = targetCountry?.currency ?? "";

  const sourceOptions = useMemo(() => fiatSourceWallets.map((wallet) => {
    const country = countryForCode(wallet.country);
    const available = Math.max(0, Number(wallet.balance) - Number(wallet.lockedBalance ?? 0));
    return {
      code: wallet.country,
      name: country?.name ?? wallet.country,
      flag: country?.flag,
      dialCode: country?.dialCode,
      currency: wallet.currency,
      extraLabel: formatCurrency(available, wallet.currency),
    };
  }), [fiatSourceWallets]);

  const targetOptions = useMemo(() => COUNTRIES
    .filter((country) =>
      country.code !== fromCountry &&
      DIRECT_CURRENCIES.has(country.currency) &&
      supportsDirectExchange(fromCurrency, country.currency)
    )
    .map((country) => ({
      code: country.code,
      name: country.name,
      flag: country.flag,
      dialCode: country.dialCode,
      currency: country.currency,
      extraLabel: walletList.some((wallet) =>
        wallet.country === country.code && wallet.currency === country.currency
      ) ? undefined : "Créé lors de la première conversion",
    })), [walletList, fromCountry, fromCurrency]);
  const canSelectUsdtDestination = CFA_CURRENCIES.has(fromCurrency) || fromCurrency === "CDF";
  const availableTargetCodes = useMemo<string[]>(
    () => [
      ...targetOptions.map((country) => country.code),
      ...(canSelectUsdtDestination ? [USDT_WALLET_COUNTRY.code] : []),
    ],
    [targetOptions, canSelectUsdtDestination],
  );

  useEffect(() => {
    if (sourceWallets.length === 0) return;
    if (!sourceWallets.some((wallet) => wallet.country === fromCountry)) {
      setFromCountry(fiatSourceWallets[0]?.country ?? usdtSourceWallet?.country ?? "");
    }
  }, [sourceWallets, fiatSourceWallets, usdtSourceWallet, fromCountry]);

  useEffect(() => {
    if (!availableTargetCodes.length) return;
    if (!availableTargetCodes.includes(toCountry)) {
      setToCountry(availableTargetCodes[0]);
    }
  }, [availableTargetCodes, toCountry]);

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

  function openExchangeReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!sourceWallet || !targetCountry || !quote || numericAmount <= 0) return;
    if (numericAmount < quote.minimumAmount) {
      toast({
        variant: "destructive",
        title: "Montant inférieur au minimum",
        description: `Le montant minimum est de ${formatCurrency(quote.minimumAmount, fromCurrency)}.`,
      });
      return;
    }
    if (numericAmount > quote.sourceAvailableBalance) {
      toast({
        variant: "destructive",
        title: "Solde insuffisant",
        description: `Solde disponible : ${formatCurrency(quote.sourceAvailableBalance, fromCurrency)}.`,
      });
      return;
    }

    setReviewOpen(true);
  }

  async function confirmExchange() {
    const numericAmount = Number(amount);
    if (submissionLock.current || !sourceWallet || !targetCountry || !quote || numericAmount <= 0) return;

    submissionLock.current = true;
    setSubmitting(true);
    const summary = {
      sourceAmount: numericAmount,
      sourceCurrency: fromCurrency,
      destinationAmount: quote.convertedAmount,
      destinationCurrency: toCurrency,
    };
    setReviewOpen(false);
    setExchangeStatus({ kind: "processing", ...summary });

    try {
      const delayMs = 10_000 + Math.floor(Math.random() * 5_001);
      await new Promise<void>((resolve) => window.setTimeout(resolve, delayMs));
      await customFetch<{ message: string }>("/api/transactions/direct-exchange", {
        method: "POST",
        body: JSON.stringify({ fromCountry, toCountry, amount: numericAmount }),
      });
      await queryClient.invalidateQueries();
      setExchangeStatus({ kind: "success", ...summary });
      setAmount("");
    } catch (error) {
      setExchangeStatus(null);
      const failure = error as { error?: { message?: string }; message?: string } | null;
      const message = failure?.error?.message ?? failure?.message ?? "Erreur lors de la conversion";
      toast({
        variant: "destructive",
        title: "Échec de la conversion",
        description: message.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
      });
    } finally {
      submissionLock.current = false;
      setSubmitting(false);
    }
  }

  const canSubmit = Boolean(
    sourceWallet &&
    targetCountry &&
    quote &&
    Number(amount) > 0 &&
    Number(amount) >= quote.minimumAmount &&
    Number(amount) <= quote.sourceAvailableBalance &&
    !quoteLoading &&
    !submitting,
  );

  return (
    <KycGate level="kyc">
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-xl font-bold">Conversion entre pays</h1>

        {exchangeStatus && (
          <div
            role="status"
            aria-live="polite"
            data-testid={`status-direct-exchange-${exchangeStatus.kind}`}
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${
              exchangeStatus.kind === "processing"
                ? "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
                : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
            }`}
          >
            {exchangeStatus.kind === "processing" ? (
              <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <p className="font-semibold">
                {exchangeStatus.kind === "processing" ? "Conversion en cours…" : "Conversion effectuée"}
              </p>
              <p className="text-sm">
                {formatExchangeAmount(exchangeStatus.sourceAmount, exchangeStatus.sourceCurrency)}
                {" → "}
                {formatExchangeAmount(exchangeStatus.destinationAmount, exchangeStatus.destinationCurrency)}
                {" "}
                {exchangeStatus.kind === "processing"
                  ? "Traitement en cours, veuillez patienter."
                  : "crédité avec succès."}
              </p>
            </div>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Choisir les portefeuilles</CardTitle>
          </CardHeader>
          <CardContent>
            {sourceWallets.length === 0 ? (
              <div className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                Aucun portefeuille compatible XAF, XOF, CDF ou USDT n’est disponible pour le moment.
              </div>
            ) : (
              <form onSubmit={openExchangeReview} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="direct-exchange-source">Pays et portefeuille source</Label>
                    <CountryPicker
                      id="direct-exchange-source"
                      options={sourceOptions}
                      value={fromCountry}
                      onChange={(country) => {
                        setExchangeStatus(null);
                        setFromCountry(country);
                        setAmount("");
                      }}
                      placeholder="Choisir le pays source"
                      searchPlaceholder="Rechercher un pays"
                      showDialCode={false}
                      aria-label="Pays et portefeuille source"
                      data-testid="select-direct-exchange-source"
                      disabled={submitting}
                      specialOption={usdtSourceWallet ? {
                        value: USDT_WALLET_COUNTRY.code,
                        label: USDT_WALLET_COUNTRY.name,
                        icon: <UsdtWalletIcon />,
                      } : undefined}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="direct-exchange-target">Pays ou portefeuille de destination</Label>
                    <CountryPicker
                      id="direct-exchange-target"
                      options={targetOptions}
                      value={toCountry}
                      onChange={(country) => {
                        setExchangeStatus(null);
                        setToCountry(country);
                      }}
                      placeholder="Choisir le pays de destination"
                      searchPlaceholder="Rechercher un pays"
                      showDialCode={false}
                      aria-label="Pays ou portefeuille de destination"
                      data-testid="select-direct-exchange-target"
                      disabled={submitting}
                      specialOption={canSelectUsdtDestination ? {
                        value: USDT_WALLET_COUNTRY.code,
                        label: USDT_WALLET_COUNTRY.name,
                        icon: <UsdtWalletIcon />,
                      } : undefined}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 rounded-xl bg-muted/40 px-4 py-3 text-sm font-semibold">
                  <span className="flex items-center gap-1"><WalletMark countryCode={fromCountry} /> {fromCurrency || "—"}</span>
                  <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />
                  <span className="flex items-center gap-1"><WalletMark countryCode={toCountry} /> {toCurrency || "—"}</span>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="direct-exchange-amount">Montant à convertir ({fromCurrency || "devise"})</Label>
                  <Input
                    id="direct-exchange-amount"
                    type="number"
                    min={quote?.minimumAmount ?? (fromCurrency === "USDT" ? "0.01" : "1")}
                    step="0.01"
                    value={amount}
                    onChange={(event) => {
                      setExchangeStatus(null);
                      setAmount(event.target.value);
                    }}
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
                  {quote && (
                    <p className={`text-xs ${
                      Number(amount) < quote.minimumAmount ? "text-destructive" : "text-muted-foreground"
                    }`}>
                      Minimum de conversion : {formatCurrency(quote.minimumAmount, fromCurrency)}.
                    </p>
                  )}
                </div>

                {quoteLoading && (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Calcul du récapitulatif…
                  </p>
                )}
                {quoteError && (
                  <p className="text-sm text-destructive" role="alert" data-testid="status-direct-exchange-quote-error">
                    {quoteError.replace(/^HTTP\s+\d+[^:]*:\s*/i, "")}
                  </p>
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

        <Dialog
          open={reviewOpen}
          onOpenChange={(open) => {
            if (!submitting) setReviewOpen(open);
          }}
        >
          <DialogContent
            className="w-[calc(100%-1rem)] max-h-[90dvh] max-w-sm overflow-y-auto rounded-2xl p-4 sm:p-5"
            data-testid="dialog-direct-exchange-review"
          >
            <DialogHeader className="pr-7 text-left">
              <DialogTitle>Vérifier la conversion</DialogTitle>
              <DialogDescription>
                Vérifiez le montant et les frais.
              </DialogDescription>
            </DialogHeader>

            {quote && targetCountry && (
              <>
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xl border bg-muted/20 p-3">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Départ</p>
                    <p className="flex min-w-0 items-start gap-1 text-sm font-semibold leading-snug">
                      <WalletMark countryCode={fromCountry} />
                      <span className="min-w-0 break-words">{walletNameForCountry(fromCountry)}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{fromCurrency}</p>
                  </div>
                  <ArrowLeftRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <div className="min-w-0 text-right">
                    <p className="text-xs text-muted-foreground">Destination</p>
                    <p className="flex min-w-0 items-start justify-end gap-1 text-sm font-semibold leading-snug">
                      <span className="min-w-0 break-words">{targetCountry.name}</span>
                      <WalletMark countryCode={toCountry} />
                    </p>
                    <p className="text-xs text-muted-foreground">{toCurrency}</p>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border p-3 sm:p-4" data-testid="summary-direct-exchange">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 text-sm">
                    <span className="min-w-0 text-muted-foreground">Montant débité</span>
                    <span className="whitespace-nowrap text-right font-semibold">
                      {formatCurrency(Number(amount), fromCurrency)}
                    </span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 text-sm">
                    <span className="min-w-0 text-muted-foreground">Taux appliqué</span>
                    <span className="whitespace-nowrap text-right font-mono text-xs sm:text-sm">
                      1 {fromCurrency} = {quote.rate.toLocaleString("fr-FR", { maximumFractionDigits: 6 })} {toCurrency}
                    </span>
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 border-t pt-3 text-sm font-semibold">
                    <span className="min-w-0">Frais totaux ({formatPercentage(quote.feeRate)})</span>
                    <span className="whitespace-nowrap text-right">
                      {formatCurrency(quote.feeAmount, fromCurrency)}
                    </span>
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 border-t pt-3 text-sm">
                    <span className="min-w-0 text-muted-foreground">Montant après frais</span>
                    <span className="whitespace-nowrap text-right font-medium">
                      {formatCurrency(quote.netSourceAmount, fromCurrency)}
                    </span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 border-t pt-3">
                    <span className="min-w-0 text-sm text-muted-foreground">Montant reçu</span>
                    <span className="whitespace-nowrap text-right text-lg font-bold text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(quote.convertedAmount, toCurrency)}
                    </span>
                  </div>
                </div>

                {!quote.destinationWalletExists && (
                  <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    Le portefeuille {targetCountry.name} ({toCurrency}) sera créé lors de cette conversion.
                  </p>
                )}
              </>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewOpen(false)}
                disabled={submitting}
                data-testid="button-direct-exchange-edit"
              >
                Modifier
              </Button>
              <Button
                type="button"
                onClick={confirmExchange}
                disabled={!canSubmit}
                data-testid="button-direct-exchange-confirm"
              >
                {submitting
                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Conversion en cours…</>
                  : "Confirmer la conversion"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </KycGate>
  );
}
