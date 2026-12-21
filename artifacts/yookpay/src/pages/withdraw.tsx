import { useState, useEffect, useCallback } from "react";
import { KycGate } from "@/components/kyc-gate";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useCreateWithdrawal,
  useGetWallets,
  customFetch,
  getGetWalletsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetTransactionsQueryKey,
  type FeePreviewBodyCountry,
  type FeePreviewBodyOperator,
} from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { sanitizeProviderNames } from "@/lib/public-messages";
import { TransactionSummaryRow } from "@/components/transaction-summary-row";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { OPERATOR_LABELS } from "@/lib/countries";
import { useCountryOperatorCatalog } from "@/lib/country-operator-catalog";
import { useAuth } from "@/lib/auth";
import { OperatorPicker } from "@/components/operator-picker";
import { NetworkPicker } from "@/components/network-picker";
import { PaymentModeSelector } from "@/components/payment-mode-selector";
import { getOperatorFlow } from "@/lib/operator-flow";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ExternalLink, Clock, Info, Copy, Check } from "lucide-react";
import { CountryPicker } from "@/components/country-picker";
import { ToastAction } from "@/components/ui/toast";

type FeeBearer = "SENDER" | "RECIPIENT";

const withdrawSchema = z.object({
  amount:   z.coerce.number().min(1, "Montant requis"),
  country:  z.string().min(2, "Veuillez sélectionner un pays"),
  operator: z.string().min(2, "Veuillez sélectionner un opérateur"),
  phone:    z.string().min(6, "Numéro de téléphone invalide"),
  beneficiaryName: z.string().trim().max(120).optional(),
  bankCode: z.string().optional(),
  accountNumber: z.string().trim().max(32).optional(),
});

type WithdrawFormValues = z.infer<typeof withdrawSchema>;
type WithdrawConfirmation = { data: WithdrawFormValues; feeBearer: FeeBearer };

type FeePreview = {
  grossAmount: number;
  feeRate: number;
  feeAmount: number;
  netAmount: number;
  currency: string;
};

type WithdrawResult = {
  transaction: { id: number; amount: number; currency: string; status: string };
  flow?: string;
  smsLink?: string | null;
  pending?: boolean;
  message?: string;
};

function getSafeOperatorUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

type PollStatus = "PENDING" | "SUCCESS" | "FAILED";

export default function Withdraw() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const withdrawMutation = useCreateWithdrawal();
  const [feeBearer, setFeeBearer] = useState<FeeBearer>("SENDER");
  const [feePreview, setFeePreview] = useState<FeePreview | null>(null);
  const [confirmation, setConfirmation] = useState<WithdrawConfirmation | null>(null);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [pendingResult, setPendingResult] = useState<WithdrawResult | null>(null);
  const [pollStatus, setPollStatus] = useState<PollStatus>("PENDING");
  const { data: walletsData } = useGetWallets();
  const countryCatalogQuery = useCountryOperatorCatalog(Boolean(user?.id));
  const {
    data: operatorAvailability,
    isError: operatorAvailabilityError,
  } = useQuery<{
    available: Record<string, {
      countryName: string;
      countryFlag: string | null;
      operatorNames: Record<string, string>;
      deposit: string[];
      withdrawal: string[];
      bankTransfer: string[];
      beneficiaryName: string[];
    }>;
  }>({
    queryKey: ["available-operators", user?.id],
    queryFn: () => customFetch("/api/services/my-available-operators"),
    staleTime: 30_000,
    enabled: Boolean(user?.id),
  });

  // ─── USDT fee rates (user-specific) ───────────────────────────────────────
  const { data: usdtFees } = useQuery<{ depositRate: number; withdrawRate: number }>({
    queryKey: ["usdt-fee-rates"],
    queryFn: () => customFetch(`/api/transactions/usdt-fee-rates?_=${Date.now()}`),
  });
  const usdtWithdrawRate = usdtFees?.withdrawRate ?? 0.02;
  const usdtWithdrawPct  = (usdtWithdrawRate * 100).toFixed(0);

  // ─── Crypto withdraw mode ─────────────────────────────────────────────────
  const [withdrawMode, setWithdrawMode] = useState<"mobile" | "crypto">("mobile");
  const [cryptoAddress, setCryptoAddress] = useState("");
  const [cryptoAmount, setCryptoAmount] = useState("10");
  const [cryptoNetworkCode, setCryptoNetworkCode] = useState("");
  const [cryptoLoading, setCryptoLoading] = useState(false);
  const {
    data: cryptoNetworkData,
    isLoading: cryptoNetworksLoading,
    isError: cryptoNetworksError,
  } = useQuery<{ networks: Array<{ assetCode: string; label: string }> }>({
    queryKey: ["usdt-active-networks"],
    queryFn: () => customFetch<{ networks: Array<{ assetCode: string; label: string }> }>("/api/transactions/crypto-min-amount"),
    staleTime: 5 * 60 * 1000,
    enabled: withdrawMode === "crypto",
  });
  const cryptoNetworks = cryptoNetworkData?.networks ?? [];
  const selectedCryptoNetwork = cryptoNetworks.find((network) => network.assetCode === cryptoNetworkCode);

  const handleCryptoWithdraw = async () => {
    if (!selectedCryptoNetwork) {
      toast({ variant: "destructive", title: "Réseau requis", description: "Sélectionnez le réseau USDT du retrait." });
      return;
    }
    const amt = parseFloat(cryptoAmount);
    if (!amt || amt < 1) { toast({ variant: "destructive", title: "Montant invalide", description: "Minimum 1 USDT" }); return; }
    if (!cryptoAddress || cryptoAddress.length < 20) { toast({ variant: "destructive", title: "Adresse invalide", description: "Veuillez saisir une adresse crypto valide" }); return; }
    setCryptoLoading(true);
    try {
      const res = await customFetch<{ address: string; netAmount: number; fee: number; message: string }>(
        "/api/transactions/crypto-withdraw",
        { method: "POST", body: JSON.stringify({ amountUsdt: amt, address: cryptoAddress, networkCode: cryptoNetworkCode }) }
      );
      toast({
        title: "Retrait initié",
        description: sanitizeProviderNames(
          res.message,
          "Votre retrait a été soumis.",
        ),
      });
      refreshWallet();
      void qc.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
      setLocation("/transactions");
    } catch (err: any) {
      const raw = err?.error?.message || err?.message || "Erreur";
      toast({
        variant: "destructive",
        title: "Échec du retrait",
        description: sanitizeProviderNames(
          raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
          "Le retrait n’a pas pu être traité.",
        ),
      });
    } finally {
      setCryptoLoading(false);
    }
  };

  const refreshWallet = useCallback(() => {
    qc.invalidateQueries({ queryKey: getGetWalletsQueryKey() });
    qc.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  }, [qc]);

  // Polling: check status every 3s until resolved
  useEffect(() => {
    if (!pendingResult) return;
    setPollStatus("PENDING");
    const txId = pendingResult.transaction.id;
    const interval = setInterval(async () => {
      try {
        const tx = await customFetch<{ status: string }>(`/api/transactions/${txId}`);
        if (tx.status === "SUCCESS") {
          setPollStatus("SUCCESS");
          refreshWallet();
          clearInterval(interval);
        } else if (tx.status === "FAILED") {
          setPollStatus("FAILED");
          refreshWallet();
          clearInterval(interval);
        }
      } catch { /* silent */ }
    }, 3000);
    return () => clearInterval(interval);
  }, [pendingResult, refreshWallet]);

  const form = useForm<WithdrawFormValues>({
    resolver: zodResolver(withdrawSchema),
    defaultValues: { amount: 1000, country: "", operator: "", phone: "", beneficiaryName: "" },
  });

  const amount   = form.watch("amount");
  const country  = form.watch("country");
  const operator = form.watch("operator");

  const countryCatalog = countryCatalogQuery.data?.countries ?? [];
  const selectedCountryData = countryCatalog.find((item) => item.code === country);
  const routeMetadata = operatorAvailability?.available[country];
  const selectedCountry = selectedCountryData;
  const countryWithdrawalOperators = operatorAvailability?.available[country]?.withdrawal;
  const availableWithdrawalOperators = countryWithdrawalOperators ?? [];
  const routeKey = `${operator}:WITHDRAWAL`;
  const requiresBeneficiaryName = Boolean(
    operatorAvailability?.available[country]?.beneficiaryName.includes(routeKey),
  );
  const catalogOperators = selectedCountryData?.operators ?? [];
  const operators = country
    ? [...new Set([...catalogOperators.map((item) => item.code), ...availableWithdrawalOperators])]
    : [];
  const operatorLabels = {
    ...(routeMetadata?.operatorNames ?? {}),
    ...Object.fromEntries(catalogOperators.map((item) => [item.code, item.name])),
  };
  const disabledOperators = operators.filter((item) => !availableWithdrawalOperators.includes(item));
  const countryOptions = countryCatalog.map((item) => {
    const available = operatorAvailability?.available[item.code]?.withdrawal ?? [];
    return {
      ...item,
      disabled: available.length === 0,
      extraLabel: operatorAvailabilityError
        ? "Indisponible"
        : operatorAvailability
          ? (available.length === 0 ? "Indisponible" : undefined)
          : "Vérification…",
    };
  });
  const isNigeriaAccountPeBankTransfer = country === "NG" &&
    operator === "BANK_TRANSFER" &&
    Boolean(operatorAvailability?.available[country]?.bankTransfer.includes("BANK_TRANSFER:WITHDRAWAL"));
  const [bankSearch, setBankSearch] = useState("");
  const nigeriaBanksQuery = useQuery<{ banks: Array<{ name: string; code: string }> }>({
    queryKey: ["accountpe-nigeria-banks"],
    queryFn: () => customFetch("/api/services/accountpe/nigeria-banks"),
    enabled: isNigeriaAccountPeBankTransfer,
    staleTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });
  const visibleNigeriaBanks = (nigeriaBanksQuery.data?.banks ?? []).filter((bank) =>
    bank.name.toLowerCase().includes(bankSearch.trim().toLowerCase()),
  );
  const flow = operator ? getOperatorFlow(operator, country) : null;
  const countryMinAmount = selectedCountry?.minAmount ?? 200;

  // USDT wallet balance (for crypto section)
  const usdtBalance = parseFloat(
    String(
      (walletsData as { country?: string; currency: string; balance: unknown }[] | undefined)
        ?.find((w) => w.currency === "USDT")?.balance ?? 0
    )
  );

  // Wallet balance for the selected country's currency
  // useGetWallets returns the array directly (not wrapped in { wallets: [...] })
  const walletCurrency = selectedCountry?.currency ?? null;
  const walletBalance = walletCurrency
    ? parseFloat(
        String(
          (walletsData as { country?: string; currency: string; balance: unknown }[] | undefined)
            ?.find((w) => w.country === country && w.currency === walletCurrency)?.balance ?? 0
        )
      )
    : 0;
  const currency = feePreview?.currency ?? selectedCountry?.currency ?? "";

  // MAX amount: ensures wallet reaches exactly 0 after fees
  const handleMax = () => {
    if (!walletBalance || walletBalance <= 0) return;
    const rate = feePreview?.feeRate ?? 0.025;
    let maxAmount: number;
    if (feeBearer === "SENDER") {
      // wallet debited = amount + fee = amount * (1 + rate)
      // so amount = walletBalance / (1 + rate)
      maxAmount = Math.floor(walletBalance / (1 + rate));
    } else {
      // wallet debited = amount exactly
      maxAmount = Math.floor(walletBalance);
    }
    maxAmount = Math.max(maxAmount, 0);
    form.setValue("amount", maxAmount, { shouldValidate: true });
  };

  useEffect(() => {
    form.setValue("operator", "");
    form.setValue("bankCode", "");
    form.setValue("accountNumber", "");
    setBankSearch("");
    setFeePreview(null);
    setPendingResult(null);
  }, [country]);

  // Instant local recalculation using the cached rate when only amount changes
  useEffect(() => {
    if (!feePreview || !amount || amount < countryMinAmount) return;
    const amt = Number(amount);
    const feeAmount = Math.max(Math.round(amt * feePreview.feeRate), 1);
    const netAmount = Math.max(amt + feeAmount, 0);
    setFeePreview((prev) =>
      prev ? { ...prev, grossAmount: amt, feeAmount, netAmount } : null
    );
  }, [amount]); // eslint-disable-line react-hooks/exhaustive-deps

  // API call for accurate rate (debounced, fires on operator/country change too)
  useEffect(() => {
    if (!amount || amount < countryMinAmount || !country || !operator) return;
    let active = true;
    const id = setTimeout(async () => {
      try {
        const { getFeePreview } = await import("@workspace/api-client-react");
        const res = await getFeePreview({
          amount,
          country: country as FeePreviewBodyCountry,
          operator: operator as FeePreviewBodyOperator,
          type: "WITHDRAWAL",
        });
        if (active) setFeePreview(res as FeePreview);
      } catch { /* silent */ }
    }, 200);
    return () => { active = false; clearTimeout(id); };
  }, [amount, country, operator]);

  const onSubmit = (data: WithdrawFormValues) => {
    if (requiresBeneficiaryName && !data.beneficiaryName?.trim()) {
      form.setError("beneficiaryName", { message: "Le nom complet du bénéficiaire est requis." });
      return;
    }
    if (isNigeriaAccountPeBankTransfer && (!data.bankCode || !data.accountNumber?.trim())) {
      form.setError(!data.bankCode ? "bankCode" : "accountNumber", {
        message: "La banque et le numéro de compte sont obligatoires pour ce retrait.",
      });
      return;
    }
    // Validate against PixPay's per-country minimum amount
    if (data.amount < countryMinAmount) {
      form.setError("amount", {
        message: `Montant minimum pour ${selectedCountry?.name ?? data.country} : ${countryMinAmount.toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR")} ${selectedCountry?.currency ?? ""}`,
      });
      return;
    }

    setConfirmation({ data, feeBearer });
    setConfirmationOpen(true);
  };

  const confirmWithdrawal = () => {
    if (!confirmation) return;
    const { data, feeBearer: confirmedFeeBearer } = confirmation;
    const currency = countryCatalog.find((countryItem) => countryItem.code === data.country)?.currency ?? "XAF";
    withdrawMutation.mutate(
      { data: {
        amount: data.amount,
        currency,
        country: data.country,
        operator: data.operator,
        phone: data.phone,
        feeBearer: confirmedFeeBearer,
        ...(data.beneficiaryName?.trim() ? { beneficiaryName: data.beneficiaryName.trim() } : {}),
        ...(data.bankCode ? { bankCode: data.bankCode } : {}),
        ...(data.accountNumber?.trim() ? { accountNumber: data.accountNumber.trim() } : {}),
      } as any },
      {
        onSuccess: (res) => {
          setConfirmationOpen(false);
          setConfirmation(null);
          const result = res as WithdrawResult;
          const operatorUrl = getSafeOperatorUrl(result.smsLink);
          const isPending = result.pending || result.transaction.status === "PENDING";
          if (isPending) {
            toast({
              title: "Retrait initié",
              description: operatorUrl
                ? "Votre retrait est en cours. Confirmez-le auprès de l’opérateur."
                : "Votre retrait est en cours. Consultez son statut dans l’historique.",
              action: operatorUrl ? (
                <ToastAction altText="Confirmer le retrait" asChild>
                  <a
                    href={operatorUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="link-confirm-pending-withdrawal"
                  >
                    Confirmer
                  </a>
                </ToastAction>
              ) : undefined,
            });
          } else if (result.transaction.status === "FAILED") {
            toast({
              title: "Retrait refusé",
              description: "L’opérateur n’a pas accepté le retrait. Consultez l’historique.",
              variant: "destructive",
            });
          } else {
            toast({
              title: "Retrait soumis",
              description: `Retrait de ${formatCurrency(result.transaction.amount, result.transaction.currency)} soumis.`,
            });
          }
          refreshWallet();
          void qc.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
          setLocation("/transactions");
        },
        onError: (err: unknown) => {
          setConfirmationOpen(false);
          setConfirmation(null);
          const raw =
            (err as { error?: { message?: string } })?.error?.message ||
            (err as { message?: string })?.message ||
            "Une erreur s'est produite lors du traitement.";
          const msg = sanitizeProviderNames(
            raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
            "Le retrait n’a pas pu être traité.",
          );
          toast({ variant: "destructive", title: "Échec du retrait", description: msg });
        },
      }
    );
  };

  const confirmationCountryCode = confirmation?.data.country ?? "";
  const confirmationCountryBase = countryCatalog.find((item) => item.code === confirmationCountryCode);
  const confirmationRouteMetadata = operatorAvailability?.available[confirmationCountryCode];
  const confirmationCountry = confirmationCountryBase;
  const confirmationAmount = confirmation?.data.amount ?? 0;
  const confirmationFeeBearer = confirmation?.feeBearer ?? feeBearer;
  const confirmationOperator = confirmation?.data.operator ?? "";
  const confirmationOperatorName =
    confirmationCountryBase?.operators.find((item) => item.code === confirmationOperator)?.name ??
    confirmationRouteMetadata?.operatorNames[confirmationOperator] ??
    OPERATOR_LABELS[confirmationOperator] ??
    confirmationOperator;

  // Show pending / Wave result screen
  if (pendingResult) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {pollStatus === "SUCCESS" ? (
                <span className="text-emerald-500">✓</span>
              ) : pollStatus === "FAILED" ? (
                <span className="text-rose-500">✗</span>
              ) : (
                <Clock className="h-5 w-5 text-amber-500" />
              )}
              {pollStatus === "SUCCESS"
                ? "Retrait confirmé !"
                : pollStatus === "FAILED"
                ? "Retrait échoué"
                : "Retrait en cours de traitement"}
            </CardTitle>
            <CardDescription>
              {pollStatus === "SUCCESS"
                ? "Les fonds ont bien été envoyés sur votre compte Mobile Money."
                : pollStatus === "FAILED"
                ? "Le retrait a échoué. Votre solde wallet a été automatiquement recrédité."
                : "Votre demande a été transmise à l'opérateur. Vérification toutes les 3 secondes."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">

            {/* Spinner while PENDING */}
            {pollStatus === "PENDING" && (
              <div className="flex flex-col items-center gap-2 py-4">
                <div className="relative w-16 h-16">
                  <svg className="w-16 h-16 animate-spin" viewBox="0 0 64 64" fill="none">
                    <circle cx="32" cy="32" r="28" stroke="#e5e7eb" strokeWidth="6" />
                    <path d="M32 4 a28 28 0 0 1 28 28" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" />
                  </svg>
                </div>
                <p className="text-xs text-muted-foreground">Vérification automatique toutes les 3s</p>
              </div>
            )}

            {/* Operator confirmation link */}
            {pollStatus === "PENDING" && pendingResult.smsLink && (
              <Alert className="border-border bg-muted/40">
                <ExternalLink className="h-4 w-4 text-primary-ink" />
                <AlertTitle className="text-foreground">
                  {pendingResult.flow === "WAVE" ? "Confirmation Wave requise" : "Continuer avec l’opérateur"}
                </AlertTitle>
                <AlertDescription className="text-muted-foreground mt-2">
                  <p className="mb-3">
                    {pendingResult.flow === "WAVE"
                      ? "Ouvrez le lien ci-dessous pour confirmer votre retrait Wave."
                      : "Ouvrez le lien ci-dessous pour finaliser votre retrait."}
                  </p>
                  <a
                    href={pendingResult.smsLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                    {pendingResult.flow === "WAVE" ? "Confirmer avec Wave" : "Continuer le retrait"}
                  </a>
                </AlertDescription>
              </Alert>
            )}

            {pollStatus === "PENDING" && !pendingResult.smsLink && (
              <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
                <Info className="h-4 w-4 text-amber-600" />
                <AlertTitle className="text-amber-700 dark:text-amber-300">Retrait en cours</AlertTitle>
                <AlertDescription className="text-amber-600 dark:text-amber-400">
                  Les fonds seront envoyés sur votre numéro Mobile Money. En cas d'échec, votre solde sera automatiquement recrédité.
                </AlertDescription>
              </Alert>
            )}

            <div className="bg-muted rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Statut</span>
                <span className={`font-medium ${
                  pollStatus === "SUCCESS" ? "text-emerald-600"
                  : pollStatus === "FAILED" ? "text-rose-600"
                  : "text-amber-600"
                }`}>
                  {pollStatus === "SUCCESS" ? "Confirmé" : pollStatus === "FAILED" ? "Échoué" : "En attente"}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Opérateur</span>
                <span className="font-medium">
                  {selectedCountryData?.operators.find((item) => item.code === operator)?.name ??
                    routeMetadata?.operatorNames[operator] ??
                    OPERATOR_LABELS[operator] ??
                    operator}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Montant</span>
                <span className="font-medium">{formatCurrency(pendingResult.transaction.amount, pendingResult.transaction.currency)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Button variant="outline" className="w-full" onClick={() => setLocation("/dashboard")}>
                Retour au dashboard
              </Button>
              <Button variant="outline" className="w-full" onClick={() => setLocation("/transactions")}>
                Voir mes transactions
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <KycGate level="kyc">
    <div className="max-w-2xl mx-auto space-y-4">

      <PaymentModeSelector
        value={withdrawMode}
        modes={["mobile", "crypto"]}
        ariaLabel="Modes de retrait"
        onChange={(mode) => {
          if (mode !== "card") setWithdrawMode(mode);
        }}
      />

      {/* ── Crypto Withdraw Form ── */}
      {withdrawMode === "crypto" && (
        <Card>
          <CardHeader>
            <CardTitle>Retrait USDT vers crypto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <label className="text-sm font-medium block mb-1.5" htmlFor="crypto-withdraw-network">Réseau</label>
              <NetworkPicker
                id="crypto-withdraw-network"
                data-testid="select-crypto-withdraw-network"
                aria-label="Réseau USDT du retrait"
                networks={cryptoNetworks}
                value={cryptoNetworkCode}
                onChange={setCryptoNetworkCode}
                placeholder={cryptoNetworksLoading ? "Chargement des réseaux..." : "Choisir un réseau"}
                disabled={cryptoNetworksLoading || cryptoNetworksError || cryptoNetworks.length === 0}
              />
              {cryptoNetworksError && (
                <p className="mt-1 text-xs text-destructive">Impossible de charger les réseaux. Réessayez avant le retrait.</p>
              )}
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">
                Adresse de destination {selectedCryptoNetwork ? `(${selectedCryptoNetwork.label})` : ""}
              </label>
              <input
                type="text"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={cryptoAddress}
                onChange={(e) => setCryptoAddress(e.target.value)}
                placeholder="Adresse compatible avec le réseau sélectionné"
              />
            </div>
            {/* Solde USDT disponible */}
            <div className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm border ${
              usdtBalance > 0
                ? "bg-primary/10 border-primary/30 text-primary-ink"
                : "bg-rose-500/8 border-rose-500/20 text-rose-600 dark:text-rose-400"
            }`}>
              <span className="font-medium">Solde disponible (USDT)</span>
              <span className="font-bold tabular-nums">{usdtBalance.toFixed(4)} USDT</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium">Montant USDT à retirer</label>
                <button
                  type="button"
                  onClick={() => setCryptoAmount(usdtBalance.toFixed(4))}
                  disabled={usdtBalance <= 0}
                  className="text-[11px] font-bold uppercase tracking-wide text-primary-ink hover:bg-primary/15 border border-primary/30 hover:border-primary/60 rounded px-2 py-0.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  MAX
                </button>
              </div>
              <input
                type="number"
                min="1"
                step="0.0001"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={cryptoAmount}
                onChange={(e) => setCryptoAmount(e.target.value)}
                placeholder={usdtBalance > 0 ? `max. ${usdtBalance.toFixed(4)} USDT` : "10"}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Vous recevrez ≈ {(parseFloat(cryptoAmount || "0") * (1 - usdtWithdrawRate)).toFixed(4)} USDT après frais ({usdtWithdrawPct}%).
              </p>
            </div>
            <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
              <Info className="h-4 w-4 text-amber-600" />
              <AlertTitle className="text-amber-700 dark:text-amber-300 text-sm">Vérifiez l'adresse</AlertTitle>
              <AlertDescription className="text-amber-600 dark:text-amber-400 text-xs mt-1">
                Assurez-vous que l'adresse correspond au réseau <strong>{selectedCryptoNetwork?.label ?? "sélectionné"}</strong>. Les fonds envoyés sur un mauvais réseau sont irrécupérables.
              </AlertDescription>
            </Alert>
            <Button className="w-full" onClick={handleCryptoWithdraw} disabled={cryptoLoading || cryptoNetworksLoading || cryptoNetworksError || !selectedCryptoNetwork}>
              {cryptoLoading ? "Traitement en cours..." : "Retirer les USDT"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Mobile Money Form ── */}
      {withdrawMode === "mobile" && <Card>
        <CardHeader>
          <CardTitle>Retrait de fonds</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">

              {/* Toggle : Qui paie les frais ? */}
              <div>
                <p className="text-sm font-medium mb-2">Qui paie les frais ?</p>
                <div className="flex rounded-lg border border-input overflow-hidden w-full">
                  <button
                    type="button"
                    onClick={() => setFeeBearer("SENDER")}
                    className={`flex-1 py-2 text-sm font-medium transition-colors ${
                      feeBearer === "SENDER"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Moi (envoyeur)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeeBearer("RECIPIENT")}
                    className={`flex-1 py-2 text-sm font-medium transition-colors border-l border-input ${
                      feeBearer === "RECIPIENT"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Destinataire
                  </button>
                </div>
              </div>

              {/* Pays */}
              <FormField
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pays</FormLabel>
                    <FormControl>
                      <CountryPicker
                        options={countryOptions}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Sélectionner un pays"
                        data-testid="select-country"
                      />
                    </FormControl>
                    {countryCatalogQuery.isError && (
                      <FormDescription className="text-destructive">
                        Le catalogue des pays est indisponible. Réessayez dans un instant.
                      </FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Opérateur */}
              {operators.length > 0 && (
                <FormField
                  control={form.control}
                  name="operator"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Opérateur</FormLabel>
                      <FormControl>
                        <OperatorPicker
                          operators={operators}
                          operatorLabels={operatorLabels}
                          disabledOperators={disabledOperators}
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Sélectionner un opérateur"
                          data-testid="select-operator"
                        />
                      </FormControl>
                      {operatorAvailabilityError && (
                        <FormDescription className="text-destructive">
                          La disponibilité des opérateurs n’a pas pu être vérifiée. Les paiements restent bloqués.
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {selectedCountry && availableWithdrawalOperators.length === 0 && operatorAvailability && (
                <p className="text-sm text-muted-foreground">
                  Aucun opérateur de retrait n’est actuellement activé pour ce pays.
                </p>
              )}

              {/* Instructions spécifiques à l'opérateur */}
              {flow === "WAVE" && (
                <Alert className="border-border bg-muted/40">
                  <Info className="h-4 w-4 text-primary-ink" />
                  <AlertTitle className="text-foreground">Retrait Wave</AlertTitle>
                  <AlertDescription className="text-muted-foreground text-sm mt-1">
                    Après validation, un lien Wave vous sera fourni pour confirmer le retrait depuis votre application Wave.
                  </AlertDescription>
                </Alert>
              )}

              {/* Téléphone */}
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Numéro</FormLabel>
                    <FormControl>
                      <div className="flex">
                        {selectedCountry && (
                          <div className="flex items-center px-3 border border-r-0 border-input rounded-l-md bg-muted text-sm text-muted-foreground font-medium select-none">
                            {selectedCountry.dialCode}
                          </div>
                        )}
                        <Input
                          type="tel"
                          placeholder="600 000 000"
                          className={selectedCountry ? "rounded-l-none" : ""}
                          data-testid="input-phone"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {isNigeriaAccountPeBankTransfer && (
                <>
                  <FormItem>
                    <FormLabel>Rechercher une banque</FormLabel>
                    <Input
                      value={bankSearch}
                      onChange={(event) => setBankSearch(event.target.value)}
                      placeholder="Saisir le nom de la banque"
                      autoComplete="off"
                    />
                    <FormDescription>
                      {nigeriaBanksQuery.isLoading
                        ? "Chargement de la liste des banques…"
                        : `${nigeriaBanksQuery.data?.banks.length ?? 0} banques disponibles`}
                    </FormDescription>
                    {nigeriaBanksQuery.isError && (
                      <Button type="button" variant="outline" size="sm" onClick={() => nigeriaBanksQuery.refetch()}>
                        Réessayer de charger les banques
                      </Button>
                    )}
                  </FormItem>
                  <FormField
                    control={form.control}
                    name="bankCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Banque du bénéficiaire</FormLabel>
                        <FormControl>
                          <select
                            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            disabled={nigeriaBanksQuery.isLoading || nigeriaBanksQuery.isError}
                            data-testid="select-nigeria-bank"
                          >
                            <option value="">Sélectionner une banque</option>
                            {visibleNigeriaBanks.map((bank) => (
                              <option key={bank.code} value={bank.code}>{bank.name}</option>
                            ))}
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="accountNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Numéro du compte bancaire</FormLabel>
                        <FormControl>
                          <Input inputMode="numeric" autoComplete="off" placeholder="Numéro de compte" {...field} />
                        </FormControl>
                        <FormDescription>Le code banque sera transmis avec ce numéro.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}

              {requiresBeneficiaryName && (
                <FormField
                  control={form.control}
                  name="beneficiaryName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nom complet du bénéficiaire</FormLabel>
                      <FormControl>
                        <Input
                          autoComplete="name"
                          placeholder={isNigeriaAccountPeBankTransfer ? "Nom du titulaire du compte bancaire" : "Nom figurant sur le compte Mobile Money"}
                          data-testid="input-beneficiary-name"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {/* Montant */}
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between mb-1">
                      <FormLabel className="mb-0">Montant</FormLabel>
                      {selectedCountry && (
                        <button
                          type="button"
                          onClick={handleMax}
                          disabled={walletBalance <= 0}
                          className="shrink-0 whitespace-nowrap min-w-[3rem] text-[11px] font-bold uppercase tracking-wide text-primary hover:text-primary/80 border border-primary/30 hover:border-primary/60 rounded px-2 py-0.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          MAX
                        </button>
                      )}
                    </div>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="1000"
                        data-testid="input-amount"
                        {...field}
                      />
                    </FormControl>
                    {selectedCountry && (
                      <FormDescription>
                        Minimum : {countryMinAmount.toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR")} {selectedCountry.currency}
                      </FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                className="w-full"
                disabled={withdrawMutation.isPending || !country || !operator}
                data-testid="button-submit-withdraw"
              >
                {withdrawMutation.isPending ? "Traitement en cours..." : "Voir le résumé"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>}

      <Dialog
        open={confirmationOpen}
        onOpenChange={(open) => {
          if (withdrawMutation.isPending) return;
          setConfirmationOpen(open);
          if (!open) setConfirmation(null);
        }}
      >
        <DialogContent className="sm:max-w-md" data-testid="dialog-summary-withdraw">
          <DialogHeader>
            <DialogTitle>Résumé du retrait</DialogTitle>
            <DialogDescription>Vérifiez les détails et les frais avant de confirmer.</DialogDescription>
          </DialogHeader>
          <div className="min-w-0 space-y-3 rounded-lg border border-border bg-muted/40 p-4">
            <TransactionSummaryRow
              label="Pays et opérateur"
              value={`${confirmationCountry?.name ?? "—"} · ${confirmationOperatorName || "—"}`}
              testId="country-operator"
            />
            <TransactionSummaryRow
              label={confirmation?.data.country === "NG" && confirmation?.data.operator === "BANK_TRANSFER" ? "Téléphone de contact" : "Numéro destinataire"}
              value={confirmation?.data.phone ?? "—"}
              testId="recipient"
            />
            {confirmation?.data.operator === "BANK_TRANSFER" && (
              <>
                <TransactionSummaryRow
                  label="Code banque"
                  value={confirmation.data.bankCode ?? "—"}
                  testId="bank-code"
                />
                <TransactionSummaryRow
                  label="Compte bancaire"
                  value={confirmation.data.accountNumber ?? "—"}
                  testId="bank-account"
                />
              </>
            )}
            {requiresBeneficiaryName && confirmation?.data.beneficiaryName && (
              <TransactionSummaryRow
                label="Bénéficiaire"
                value={confirmation.data.beneficiaryName}
                testId="beneficiary"
              />
            )}
            {feePreview ? (() => {
              const fee = Math.max(Math.round(confirmationAmount * feePreview.feeRate), 1);
              const currencyCode = confirmationCountry?.currency ?? feePreview.currency;
              return confirmationFeeBearer === "SENDER" ? (
                <>
                  <TransactionSummaryRow
                    label="Montant reçu par le destinataire"
                    value={formatCurrency(confirmationAmount, currencyCode)}
                    testId="recipient-amount"
                    amount
                  />
                  <TransactionSummaryRow
                    label={`Frais (${(feePreview.feeRate * 100).toFixed(1)}%), à votre charge`}
                    value={`+ ${formatCurrency(fee, currencyCode)}`}
                    testId="fees"
                    amount
                    tone="negative"
                  />
                  <Separator className="my-1" />
                  <TransactionSummaryRow
                    label="Total débité de votre wallet"
                    value={formatCurrency(confirmationAmount + fee, currencyCode)}
                    testId="wallet-debit"
                    amount
                    emphasized
                    tone="negative"
                  />
                </>
              ) : (
                <>
                  <TransactionSummaryRow
                    label="Montant débité de votre wallet"
                    value={formatCurrency(confirmationAmount, currencyCode)}
                    testId="wallet-debit"
                    amount
                  />
                  <TransactionSummaryRow
                    label={`Frais (${(feePreview.feeRate * 100).toFixed(1)}%), à la charge du destinataire`}
                    value={`− ${formatCurrency(fee, currencyCode)}`}
                    testId="fees"
                    amount
                    tone="negative"
                  />
                  <Separator className="my-1" />
                  <TransactionSummaryRow
                    label="Le destinataire reçoit"
                    value={formatCurrency(Math.max(confirmationAmount - fee, 0), currencyCode)}
                    testId="recipient-net-amount"
                    amount
                    emphasized
                    tone="positive"
                  />
                </>
              );
            })() : (
              <p className="text-sm text-muted-foreground">Aperçu des frais indisponible pour le moment.</p>
            )}
          </div>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={withdrawMutation.isPending}
              data-testid="button-edit-withdraw-summary"
              onClick={() => {
                setConfirmationOpen(false);
                setConfirmation(null);
              }}
            >
              Modifier
            </Button>
            <Button
              type="button"
              onClick={confirmWithdrawal}
              disabled={!confirmation || withdrawMutation.isPending}
              data-testid="button-confirm-withdraw-summary"
            >
              {withdrawMutation.isPending ? "Traitement en cours..." : "Confirmer le retrait"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </KycGate>
  );
}
