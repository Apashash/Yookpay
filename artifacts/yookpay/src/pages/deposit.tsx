import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useCreateDeposit,
  customFetch,
  getGetWalletsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetTransactionsQueryKey,
  type FeePreviewBodyCountry,
  type FeePreviewBodyOperator,
} from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";
import { useCountryOperatorCatalog } from "@/lib/country-operator-catalog";
import { getOperatorFlow } from "@/lib/operator-flow";
import { useAuth } from "@/lib/auth";
import { TransactionSummaryRow } from "@/components/transaction-summary-row";
import { CountryPicker } from "@/components/country-picker";
import { YookPayLogo } from "@/components/yookpay-logo";
import { OperatorPicker } from "@/components/operator-picker";
import { NetworkPicker } from "@/components/network-picker";
import { getDepositContinuation } from "@/lib/deposit-flow";
import { sanitizeProviderNames } from "@/lib/public-messages";
import { DepositConfirmation } from "@/components/deposit-confirmation";
import { PaymentModeSelector, type PaymentMode } from "@/components/payment-mode-selector";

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
import { ExternalLink, Info, Copy, Check } from "lucide-react";

type FeeBearer = "SENDER" | "RECIPIENT";

const depositSchema = z.object({
  amount:   z.coerce.number().min(1, "Montant requis"),
  country:  z.string().min(2, "Veuillez sélectionner un pays"),
  operator: z.string().min(2, "Veuillez sélectionner un opérateur"),
  phone:    z.string().optional(),
  omOtp:    z.string().optional(),
});

type DepositFormValues = z.infer<typeof depositSchema>;

type FeePreview = {
  grossAmount: number;
  feeRate: number;
  feeAmount: number;
  netAmount: number;
  currency: string;
};

type DepositResult = {
  transaction: { id: number; amount: number; currency: string; status: string };
  flow?: string;
  smsLink?: string | null;
  pending?: boolean;
  message?: string;
  paymentLink?: string | null;
  actionLinks?: Array<{ label: string; url: string }>;
  qrCodeDataUrl?: string | null;
};

type PollStatus = "PENDING" | "SUCCESS" | "FAILED";

const COUNTDOWN_SECONDS = 8 * 60; // 8 minutes

export default function Deposit() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const depositMutation = useCreateDeposit();
  const minimumsQuery = useQuery<{
    minimums: Record<string, { deposit: number; withdrawal: number }>;
  }>({
    queryKey: ["/api/transactions/minimums"],
    queryFn: () => customFetch("/api/transactions/minimums"),
    staleTime: 60_000,
  });
  const [feeBearer, setFeeBearer] = useState<FeeBearer>("SENDER");
  const [feePreview, setFeePreview] = useState<FeePreview | null>(null);
  const [confirmationBody, setConfirmationBody] = useState<Record<string, unknown> | null>(null);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [pendingResult, setPendingResult] = useState<DepositResult | null>(null);
  const [qmoneyOtp, setQmoneyOtp] = useState("");
  const [qmoneyConfirming, setQmoneyConfirming] = useState(false);
  const [qmoneyConfirmed, setQmoneyConfirmed] = useState(false);
  const [pollStatus, setPollStatus] = useState<PollStatus>("PENDING");
  const [timeLeft, setTimeLeft] = useState(COUNTDOWN_SECONDS);
  const [failureReason, setFailureReason] = useState<string | null>(null);
  const [afribaOtpSending, setAfribaOtpSending] = useState(false);
  const [afribaOtpSent, setAfribaOtpSent] = useState(false);
  const [serverOtpRouteKey, setServerOtpRouteKey] = useState("");

  // ─── Crypto deposit mode ──────────────────────────────────────────────────
  const [depositMode, setDepositMode] = useState<PaymentMode>("mobile");

  // ─── Card deposit (Maviance e-nkap) ───────────────────────────────────────
  const [cardCountry, setCardCountry] = useState("CM");
  const [cardAmount, setCardAmount] = useState("");
  const [cardLoading, setCardLoading] = useState(false);

  // e-nkap card collection only supports these currencies
  const CARD_CURRENCIES = ["XAF", "NGN", "USD", "EUR", "GBP", "CAD"];
  const handleCardDeposit = async () => {
    const amt = parseFloat(cardAmount);
    const cardCurrency = COUNTRIES.find((c) => c.code === cardCountry)?.currency ?? "";
    const cardMinimum = Math.max(100, minimumsQuery.data?.minimums[cardCurrency]?.deposit ?? 0);
    if (!amt || amt < cardMinimum) {
      toast({ variant: "destructive", title: "Montant invalide", description: `Le montant minimum est de ${cardMinimum} ${cardCurrency}` });
      return;
    }
    const cc = COUNTRIES.find((c) => c.code === cardCountry);
    if (!cc) return;
    setCardLoading(true);
    try {
      const res = await customFetch<{ redirectUrl: string }>(
        "/api/transactions/card-deposit",
        {
          method: "POST",
          body: JSON.stringify({
            amount: amt,
            currency: cc.currency,
            country: cardCountry,
            redirectUrl: `${window.location.origin}/transactions`,
          }),
        }
      );
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl;
      } else {
        toast({ variant: "destructive", title: "Erreur", description: "Aucune page de paiement retournée." });
      }
    } catch (err: any) {
      const raw = err?.error?.message || err?.message || "Erreur";
      toast({
        variant: "destructive",
        title: "Erreur",
        description: sanitizeProviderNames(
          raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
          "Le dépôt par carte n’a pas pu être traité.",
        ),
      });
    } finally {
      setCardLoading(false);
    }
  };
  const [cryptoMinAmount, setCryptoMinAmount] = useState<number>(1);
  const [cryptoAmountUsdt, setCryptoAmountUsdt] = useState("1");
  const [cryptoNetworkCode, setCryptoNetworkCode] = useState("");
  const [cryptoNetworks, setCryptoNetworks] = useState<Array<{ assetCode: string; label: string }>>([]);
  const [cryptoNetworksLoading, setCryptoNetworksLoading] = useState(true);
  const [cryptoNetworksError, setCryptoNetworksError] = useState(false);
  const [cryptoResult, setCryptoResult] = useState<{
    payAddress: string | null; payMemo?: string | null; paymentIntentId: string; payAmount: string; payCurrency: string; network: string; expiresAt?: string | null; message: string;
    transaction?: { id: number; status: string; netAmount?: string };
  } | null>(null);
  const [cryptoLoading, setCryptoLoading] = useState(false);
  const [cryptoPollStatus, setCryptoPollStatus] = useState<"waiting" | "success" | "failed">("waiting");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    customFetch<{ minAmount: number; networks: Array<{ assetCode: string; label: string }> }>("/api/transactions/crypto-min-amount")
      .then((response: { minAmount: number; networks: Array<{ assetCode: string; label: string }> }) => {
        if (!active) return;
        if (!Array.isArray(response.networks) || response.networks.length === 0) {
          throw new Error("No USDT networks returned");
        }
        setCryptoMinAmount(response.minAmount);
        setCryptoNetworks(response.networks);
        setCryptoNetworksError(false);
        setCryptoNetworkCode((current) =>
          response.networks.some((network) => network.assetCode === current) ? current : "",
        );
      })
      .catch(() => {
        if (active) setCryptoNetworksError(true);
      })
      .finally(() => {
        if (active) setCryptoNetworksLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyAddress = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCryptoDeposit = async () => {
    if (!cryptoNetworkCode) {
      toast({ variant: "destructive", title: "Réseau requis", description: "Sélectionnez le réseau USDT avant de continuer." });
      return;
    }
    const amt = Number(cryptoAmountUsdt);
    if (!Number.isFinite(amt) || amt < cryptoMinAmount) {
      toast({ variant: "destructive", title: "Montant invalide", description: `Minimum ${cryptoMinAmount} USDT` });
      return;
    }
    setCryptoLoading(true);
    try {
      const res = await customFetch<{
        payAddress: string | null; payMemo?: string | null; paymentIntentId: string;
        payAmount: string; payCurrency: string; network: string; expiresAt?: string | null;
        message: string; transaction?: { id: number; status: string; netAmount?: string };
      }>(
        "/api/transactions/crypto-deposit",
        { method: "POST", body: JSON.stringify({ amountUsdt: cryptoAmountUsdt, networkCode: cryptoNetworkCode }) }
      );
      setCryptoResult(res);
      toast({ title: "Adresse générée", description: "Envoyez vos USDT à l'adresse ci-dessous." });
    } catch (err: any) {
      const raw = err?.error?.message || err?.message || "Erreur";
      toast({
        variant: "destructive",
        title: "Erreur",
        description: sanitizeProviderNames(
          raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
          "Le dépôt crypto n’a pas pu être créé.",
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

  // Check the crypto deposit status every 10 seconds after address creation.
  useEffect(() => {
    if (!cryptoResult?.transaction?.id) return;
    setCryptoPollStatus("waiting");
    const txId = cryptoResult.transaction.id;
    const interval = setInterval(async () => {
      try {
        const tx = await customFetch<{ status: string }>(`/api/transactions/${txId}`);
        if (tx.status === "SUCCESS") {
          setCryptoPollStatus("success");
          refreshWallet();
          clearInterval(interval);
        } else if (tx.status === "FAILED") {
          setCryptoPollStatus("failed");
          clearInterval(interval);
        }
      } catch { /* ignore, keep polling */ }
    }, 10_000);
    return () => clearInterval(interval);
  }, [cryptoResult, refreshWallet]);

  // Countdown: 8-minute visual timer (server handles actual expiry via background worker)
  useEffect(() => {
    if (!pendingResult) return;
    setPollStatus("PENDING");
    setTimeLeft(COUNTDOWN_SECONDS);
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [pendingResult]);

  useEffect(() => {
    setQmoneyOtp("");
    setQmoneyConfirmed(false);
  }, [pendingResult?.transaction.id]);

  // Polling: check status every 10s until resolved
  useEffect(() => {
    if (!pendingResult) return;
    const txId = pendingResult.transaction.id;
    const interval = setInterval(async () => {
      try {
        const tx = await customFetch<{ status: string; metadata?: Record<string, unknown> }>(`/api/transactions/${txId}`);
        if (tx.status === "SUCCESS") {
          setPollStatus("SUCCESS");
          refreshWallet();
          clearInterval(interval);
        } else if (tx.status === "FAILED") {
          const pixMsg = typeof tx.metadata?.pixMessage === "string" ? tx.metadata.pixMessage : null;
          setFailureReason(pixMsg);
          setPollStatus("FAILED");
          clearInterval(interval);
        }
      } catch { /* Retry on the next interval after a network error. */ }
    // Maviance recommends at most one verifytx call every 10 seconds per
    // transaction. This endpoint may perform that provider check.
    }, 10_000);
    return () => clearInterval(interval);
  }, [pendingResult, refreshWallet]);

  useEffect(() => {
    if (!pendingResult || pollStatus === "PENDING") return;

    const isSuccess = pollStatus === "SUCCESS";
    toast({
      title: isSuccess ? "Dépôt confirmé" : "Dépôt échoué",
      description: isSuccess
        ? "Votre dépôt a été confirmé par l’opérateur."
        : sanitizeProviderNames(
            failureReason,
            "L’opérateur n’a pas validé le dépôt.",
          ),
      variant: isSuccess ? "default" : "destructive",
    });
    refreshWallet();
    void qc.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
    setLocation("/transactions");
  }, [pendingResult, pollStatus, failureReason, refreshWallet, qc, setLocation, toast]);

  const confirmQmoneyOtp = useCallback(async () => {
    if (!pendingResult || !qmoneyOtp.trim() || qmoneyConfirming) return;
    setQmoneyConfirming(true);
    try {
      await customFetch("/api/transactions/pixpay/qmoney/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionId: pendingResult.transaction.id,
          otp: qmoneyOtp.trim(),
        }),
      });
      setQmoneyOtp("");
      setQmoneyConfirmed(true);
      toast({
        title: "Code QMoney envoyé",
        description: "La transaction reste en attente de confirmation de l’opérateur.",
      });
    } catch (error) {
      const message =
        (error as { error?: { message?: string } })?.error?.message ??
        (error as { message?: string })?.message ??
        "La confirmation QMoney a échoué. Vérifiez le code et réessayez.";
      toast({
        title: "Confirmation impossible",
        description: sanitizeProviderNames(
          message,
          "La confirmation n’a pas abouti. Vérifiez le code et réessayez.",
        ),
        variant: "destructive",
      });
    } finally {
      setQmoneyConfirming(false);
    }
  }, [pendingResult, qmoneyOtp, qmoneyConfirming, toast]);

  const form = useForm<DepositFormValues>({
    resolver: zodResolver(depositSchema),
    defaultValues: { amount: 1000, country: "", operator: "", phone: "", omOtp: "" },
  });

  const amount   = form.watch("amount");
  const country  = form.watch("country");
  const operator = form.watch("operator");

  const countryCatalogQuery = useCountryOperatorCatalog(Boolean(user?.id));
  const countryCatalog = countryCatalogQuery.data?.countries ?? [];
  const selectedCountryData = countryCatalog.find((item) => item.code === country);
  const selectedCountry = selectedCountryData;
  const countryOptions = countryCatalog;
  const cardCountryOptions = countryOptions.filter(
    (item) => CARD_CURRENCIES.includes(item.currency),
  );
  const cardCountryOptionCodes = cardCountryOptions.map((item) => item.code).join(",");
  const catalogOperators = selectedCountryData?.operators ?? [];
  const operators = catalogOperators.map((item) => item.code);
  const operatorLabels = Object.fromEntries(catalogOperators.map((item) => [item.code, item.name]));
  useEffect(() => {
    const firstAvailableCountry = cardCountryOptions[0]?.code;
    if (firstAvailableCountry && !cardCountryOptionCodes.split(",").includes(cardCountry)) {
      setCardCountry(firstAvailableCountry);
    }
  }, [cardCountry, cardCountryOptionCodes]);
  const isAccountPeHostedNigeria = country === "NG" && operator === "BANK_TRANSFER";
  const flow = operator ? getOperatorFlow(operator, country) : null;
  const routeOtp = country === "BF" && operator === "WLIGDICASH"
    ? { required: true, mode: "API", ussdCode: null }
    : country === "BF" && operator === "ORANGE"
      ? { required: true, mode: "USSD", ussdCode: "#144*82#" }
      : undefined;
  const usesApiOtp = routeOtp?.mode === "API";
  const requiresOtp = (routeOtp ? routeOtp.required : flow === "OTP" && country !== "CM") ||
    serverOtpRouteKey === `${country}:${operator}`;

  useEffect(() => {
    form.setValue("operator", "");
    form.setValue("omOtp", "");
    setServerOtpRouteKey("");
    setFeePreview(null);
    setPendingResult(null);
  }, [country]);

  useEffect(() => {
    form.setValue("omOtp", "");
    setAfribaOtpSent(false);
    setServerOtpRouteKey("");
  }, [operator]);

  const sendAfribapayOtp = async () => {
    const phone = form.getValues("phone") ?? "";
    if (!phone || phone.replace(/\D/g, "").length < 6) {
      form.setError("phone", { message: "Saisissez un numéro valide avant de demander le code." });
      return;
    }
    if (!amount || !country || !operator) return;
    setAfribaOtpSending(true);
    try {
      await customFetch("/api/transactions/afribapay/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: Number(amount), country, operator, phone }),
      });
      setAfribaOtpSent(true);
      toast({ title: "Code envoyé", description: "Saisissez le code reçu sur votre téléphone." });
    } catch (error) {
      const message =
        (error as { error?: { message?: string } })?.error?.message ??
        (error as { message?: string })?.message ??
        "Le code n’a pas pu être envoyé.";
      toast({
        title: "Envoi impossible",
        description: sanitizeProviderNames(message, "Le code n’a pas pu être envoyé."),
        variant: "destructive",
      });
    } finally {
      setAfribaOtpSending(false);
    }
  };

  const countryMinAmount = selectedCountry?.minAmount ?? 200;
  const depositMinimumAmount =
    minimumsQuery.data?.minimums[selectedCountry?.currency ?? ""]?.deposit ?? countryMinAmount;

  // Instant local recalculation using the cached rate when only amount changes
  useEffect(() => {
    if (!feePreview || !amount || amount < depositMinimumAmount) return;
    const feeAmount = Math.max(Math.round(amount * feePreview.feeRate), 1);
    const netAmount = Math.max(amount - feeAmount, 0);
    setFeePreview((prev) =>
      prev ? { ...prev, grossAmount: Number(amount), feeAmount: Number(feeAmount), netAmount: Number(netAmount) } : null
    );
  }, [amount, depositMinimumAmount]); // eslint-disable-line react-hooks/exhaustive-deps

  // API call for accurate rate (debounced, fires on operator/country change too)
  useEffect(() => {
    if (!amount || amount < depositMinimumAmount || !country || !operator) return;
    let active = true;
    const id = setTimeout(async () => {
      try {
        const { getFeePreview } = await import("@workspace/api-client-react");
        const res = await getFeePreview({
          amount,
          country: country as FeePreviewBodyCountry,
          operator: operator as FeePreviewBodyOperator,
          type: "DEPOSIT",
        });
        if (active) setFeePreview(res as FeePreview);
      } catch { /* silent */ }
    }, 200);
    return () => { active = false; clearTimeout(id); };
  }, [amount, country, operator, depositMinimumAmount]);

  const onSubmit = (data: DepositFormValues) => {
    if (!isAccountPeHostedNigeria && (data.phone?.replace(/\D/g, "").length ?? 0) < 6) {
      form.setError("phone", { message: "Un numéro de téléphone valide est requis." });
      return;
    }
    // Validate against PixPay's per-country minimum amount
    const countryMin = depositMinimumAmount;
    if (data.amount < countryMin) {
      form.setError("amount", {
        message: `Montant minimum pour ${selectedCountry?.name ?? data.country} : ${countryMin.toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR")} ${selectedCountry?.currency ?? ""}`,
      });
      return;
    }

    const body: Record<string, unknown> = {
      amount: data.amount,
      country: data.country,
      operator: data.operator,
      feeBearer,
    };
    if (!isAccountPeHostedNigeria) {
      body.phone = data.phone ?? "";
    }
    // In Cameroon, OTP "0000" is sent automatically and needs no user input.
    const isCmOtp = !routeOtp && flow === "OTP" && data.country === "CM";
    const otpToSend = requiresOtp ? data.omOtp : isCmOtp ? "0000" : undefined;
    if (otpToSend) body["omOtp"] = otpToSend;

    setConfirmationBody(body);
    setConfirmationOpen(true);
  };

  const confirmDeposit = () => {
    if (!confirmationBody) return;
    depositMutation.mutate(
      { data: confirmationBody as unknown as Parameters<typeof depositMutation.mutate>[0]["data"] },
      {
        onSuccess: (res) => {
          setConfirmationOpen(false);
          setConfirmationBody(null);
          const result = res as DepositResult;
          const continuation = getDepositContinuation(result);
          if (continuation.kind === "external") {
            window.location.assign(continuation.url);
            return;
          }
          if (continuation.kind === "confirmation") {
            const toastMessage =
              "Votre dépôt est en cours. Veuillez le valider avant son annulation par l’opérateur.";
            setPendingResult(result);
            toast({
              title: result.flow === "QMONEY" ? "Code QMoney requis" : "Dépôt en cours",
              description: result.flow === "QMONEY"
                ? "Saisissez le code reçu sur la page de confirmation."
                : toastMessage,
            });
          } else if (result.transaction.status === "FAILED") {
            toast({
              title: "Dépôt refusé",
              description: sanitizeProviderNames(
                result.message,
                "L’opérateur a refusé le paiement.",
              ),
              variant: "destructive",
            });
            refreshWallet();
            void qc.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
            setLocation("/transactions");
          } else {
            toast({
              title: "Dépôt envoyé",
              description: `Dépôt de ${formatCurrency(result.transaction.amount, result.transaction.currency)} soumis.`,
            });
            refreshWallet();
            void qc.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
            setLocation("/transactions");
          }
        },
        onError: (err: unknown) => {
          setConfirmationOpen(false);
          setConfirmationBody(null);
          const apiError = err as { data?: { error?: string; message?: string } };
          if (apiError?.data?.error === "OtpRequired") {
            setServerOtpRouteKey(`${country}:${operator}`);
            form.setValue("omOtp", "");
            toast({
              title: "Code de paiement requis",
              description: apiError.data.message ?? "Saisissez le code demandé par votre opérateur, puis validez à nouveau.",
              variant: "destructive",
            });
            return;
          }
          const raw =
            (err as { error?: { message?: string } })?.error?.message ||
            (err as { message?: string })?.message ||
            "Une erreur s'est produite lors du traitement.";
          const msg = sanitizeProviderNames(
            raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
            "Le dépôt n’a pas pu être traité.",
          );
          toast({ variant: "destructive", title: "Échec du dépôt", description: msg });
        },
      }
    );
  };

  const currency = feePreview?.currency ?? selectedCountry?.currency ?? "";
  const confirmationCountryCode = String(confirmationBody?.country ?? "");
  const confirmationCountryBase = countryCatalog.find((item) => item.code === confirmationCountryCode);
  const confirmationCountry = confirmationCountryBase;
  const confirmationOperator = String(confirmationBody?.operator ?? "");
  const confirmationOperatorName =
    confirmationCountryBase?.operators.find((item) => item.code === confirmationOperator)?.name ??
    OPERATOR_LABELS[confirmationOperator] ??
    confirmationOperator;
  const confirmationAmount = Number(confirmationBody?.amount ?? 0);
  const confirmationFeeBearer: FeeBearer = confirmationBody?.feeBearer === "RECIPIENT" ? "RECIPIENT" : "SENDER";

  // Show pending / Wave result screen
  if (pendingResult) {
    return (
      <DepositConfirmation
        pendingResult={pendingResult}
        pollStatus={pollStatus}
        failureReason={
          failureReason
            ? sanitizeProviderNames(failureReason, "Le dépôt a échoué.")
            : null
        }
        timeLeft={timeLeft}
        qmoneyOtp={qmoneyOtp}
        qmoneyConfirming={qmoneyConfirming}
        qmoneyConfirmed={qmoneyConfirmed}
        onQmoneyOtpChange={setQmoneyOtp}
        onConfirmQmoneyOtp={confirmQmoneyOtp}
        onNavigate={setLocation}
      />
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">

      <PaymentModeSelector
        value={depositMode}
        onChange={(mode) => {
          setDepositMode(mode);
          if (mode === "mobile") setCryptoResult(null);
        }}
      />

      {/* ── Card Deposit Form (Maviance e-nkap) ── */}
      {depositMode === "card" && (
        <Card>
          <CardHeader>
            <CardTitle>Dépôt par carte bancaire</CardTitle>
            <CardDescription>
              Payez avec votre carte Visa ou Mastercard via une page de paiement sécurisée.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <label className="text-sm font-medium block mb-1.5">Pays / Devise</label>
              <CountryPicker
                options={cardCountryOptions}
                value={cardCountry}
                onChange={setCardCountry}
                placeholder="Sélectionner un pays"
                data-testid="select-card-country"
              />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">
                Montant ({COUNTRIES.find((c) => c.code === cardCountry)?.currency ?? ""})
              </label>
              {(() => {
                const cardCurrency = COUNTRIES.find((c) => c.code === cardCountry)?.currency ?? "";
                const cardMinimum = Math.max(100, minimumsQuery.data?.minimums[cardCurrency]?.deposit ?? 0);
                return (
                  <>
                    <Input
                      type="number"
                      min={cardMinimum}
                      step={1}
                      placeholder={`Minimum ${cardMinimum}`}
                      value={cardAmount}
                      onChange={(e) => setCardAmount(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground mt-1">Minimum : {cardMinimum} {cardCurrency}</p>
                  </>
                );
              })()}
            </div>
            <Alert className="border-border bg-muted/40">
              <Info className="h-4 w-4 text-primary-ink" />
              <AlertTitle className="text-foreground text-sm">Paiement sécurisé</AlertTitle>
              <AlertDescription className="text-muted-foreground text-xs mt-1">
                Vous serez redirigé vers une page de paiement sécurisée pour saisir vos informations de carte. Une fois le paiement confirmé, votre portefeuille sera crédité automatiquement.
              </AlertDescription>
            </Alert>
            <Button className="w-full font-bold" onClick={handleCardDeposit} disabled={cardLoading || !cardAmount || !cardCountryOptions.length}>
              {cardLoading ? "Redirection en cours..." : "Payer par carte"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Crypto Deposit Form ── */}
      {depositMode === "crypto" && (
        <Card>
          <CardHeader>
            <CardTitle>Dépôt USDT (Crypto)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {!cryptoResult ? (
              <>
                <div>
                  <label className="text-sm font-medium block mb-1.5" htmlFor="crypto-network">Réseau USDT</label>
                  <NetworkPicker
                    id="crypto-network"
                    aria-label="Réseau USDT"
                    data-testid="select-crypto-deposit-network"
                    networks={cryptoNetworks}
                    value={cryptoNetworkCode}
                    onChange={setCryptoNetworkCode}
                    placeholder={cryptoNetworksLoading ? "Chargement des réseaux..." : "Choisir un réseau"}
                    disabled={cryptoNetworksLoading || cryptoNetworksError || cryptoNetworks.length === 0}
                  />
                </div>
                {cryptoNetworksError ? (
                  <Alert variant="destructive">
                    <Info className="h-4 w-4" />
                    <AlertTitle className="text-sm">Réseaux indisponibles</AlertTitle>
                    <AlertDescription className="text-xs">
                      Impossible de charger les réseaux USDT. Réessayez avant de générer une adresse.
                    </AlertDescription>
                  </Alert>
                ) : null}
                <div>
                  <label className="text-sm font-medium block mb-1">Montant USDT à déposer</label>
                  <p className="text-xs text-muted-foreground mb-1.5">Minimum : <span className="font-semibold text-amber-600">{cryptoMinAmount} USDT</span></p>
                  <input
                    type="number"
                    min={cryptoMinAmount}
                    step="0.5"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    value={cryptoAmountUsdt}
                    onChange={(e) => setCryptoAmountUsdt(e.target.value)}
                    placeholder={cryptoMinAmount.toString()}
                  />
                </div>
                <Alert className="border-border bg-muted/40">
                  <Info className="h-4 w-4 text-primary-ink" />
                  <AlertTitle className="text-foreground text-sm">
                    {cryptoNetworks.find((network) => network.assetCode === cryptoNetworkCode)?.label ?? "Réseau de dépôt"}
                  </AlertTitle>
                  <AlertDescription className="text-muted-foreground text-xs mt-1">
                    Envoyez uniquement des USDT sur le réseau sélectionné. Un transfert depuis un autre réseau peut entraîner la perte des fonds.
                  </AlertDescription>
                </Alert>
                <Button
                  className="w-full"
                  onClick={handleCryptoDeposit}
                  disabled={cryptoLoading || cryptoNetworksLoading || cryptoNetworksError || !cryptoNetworkCode}
                >
                  {cryptoLoading ? "Génération en cours..." : "Générer une adresse de dépôt"}
                </Button>
              </>
            ) : cryptoPollStatus === "success" ? (
              /* ── Succès ── */
              <div className="flex flex-col items-center gap-4 py-6">
                <div className="h-16 w-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                  <Check className="h-9 w-9 text-emerald-600" />
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-400">Dépôt réussi !</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Le dépôt est confirmé et votre solde USDT a été mis à jour.
                  </p>
                </div>
                <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => setLocation("/dashboard")}>
                  Voir mon wallet
                </Button>
              </div>
            ) : cryptoPollStatus === "failed" ? (
              /* ── Échec ── */
              <div className="flex flex-col items-center gap-4 py-6">
                <div className="h-16 w-16 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
                  <Info className="h-9 w-9 text-red-600" />
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-red-700 dark:text-red-400">Dépôt échoué</p>
                  <p className="text-sm text-muted-foreground mt-1">La transaction n'a pas été confirmée. Contactez le support si des fonds ont été envoyés.</p>
                </div>
                <div className="flex gap-2 w-full">
                  <Button variant="outline" className="flex-1" onClick={() => { setCryptoResult(null); setCryptoAmountUsdt(cryptoMinAmount.toString()); setCryptoPollStatus("waiting"); }}>
                    Réessayer
                  </Button>
                  <Button variant="outline" className="flex-1" onClick={() => setLocation("/dashboard")}>
                    Dashboard
                  </Button>
                </div>
              </div>
            ) : (
              /* ── En attente + spinner ── */
              <div className="space-y-4">
                {/* Adresse */}
                <div className="rounded-lg bg-primary-soft/35 border border-primary/30 p-4">
                  <p className="text-xs text-primary-ink font-semibold uppercase mb-3">
                    Adresse de dépôt USDT {cryptoResult.network}
                  </p>
                  {cryptoResult.payAddress ? (
                    <>
                      <div className="flex flex-col items-center gap-2 mb-4">
                        <div className="rounded-xl border border-primary/25 bg-white p-3 shadow-sm">
                          <div className="relative">
                            <QRCodeSVG
                              value={cryptoResult.payAddress}
                              size={208}
                              level="H"
                              marginSize={3}
                              bgColor="#ffffff"
                              fgColor="#26320c"
                              title="QR code de l’adresse de dépôt USDT"
                            />
                            <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl border-4 border-white bg-white shadow-sm">
                              <YookPayLogo size="sm" showText={false} />
                            </div>
                          </div>
                        </div>
                        <p className="text-center text-xs text-muted-foreground">
                          Scannez avec votre portefeuille USDT, puis vérifiez le réseau et le montant.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 mb-3">
                        <code className="flex-1 text-xs font-mono bg-background border rounded px-3 py-2 break-all">
                          {cryptoResult.payAddress}
                        </code>
                        <Button size="sm" variant="outline" onClick={() => handleCopyAddress(cryptoResult.payAddress!)}>
                          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Montant exact à envoyer</span>
                        <span className="font-bold font-mono">{cryptoResult.payAmount} {cryptoResult.payCurrency}</span>
                      </div>
                      {cryptoResult.payMemo && (
                        <div className="flex justify-between gap-3 text-sm mb-1">
                          <span className="text-muted-foreground">Mémo requis</span>
                          <span className="font-mono font-bold break-all">{cryptoResult.payMemo}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Réseau</span>
                        <span className="font-medium">{cryptoResult.network}</span>
                      </div>
                      {cryptoResult.expiresAt && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Expire le {new Date(cryptoResult.expiresAt).toLocaleString()}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">{cryptoResult.message}</p>
                  )}
                </div>

                {/* Spinner de vérification */}
                <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-4">
                  <svg className="h-5 w-5 text-primary-ink animate-spin flex-shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <div>
                    <p className="text-sm font-medium text-foreground">Vérification du paiement en cours…</p>
                    <p className="text-xs text-muted-foreground mt-0.5">La vérification peut prendre de 1 seconde à 10 minutes. Cette page se met à jour automatiquement.</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="outline"
                    className="h-auto min-h-10 w-full whitespace-normal px-3 py-2 text-center leading-tight sm:flex-1"
                    data-testid="button-new-deposit"
                    onClick={() => { setCryptoResult(null); setCryptoAmountUsdt(cryptoMinAmount.toString()); setCryptoPollStatus("waiting"); }}
                  >
                    Nouveau dépôt
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto min-h-10 w-full whitespace-normal px-3 py-2 text-center leading-tight sm:flex-1"
                    data-testid="button-back-to-dashboard"
                    onClick={() => setLocation("/dashboard")}
                  >
                    Retour au dashboard
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Mobile Money Form ── */}
      {depositMode === "mobile" && <Card>
        <CardHeader>
          <CardTitle>Dépôt de fonds</CardTitle>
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
                    Envoyeur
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
                    Destinataire (moi)
                  </button>
                </div>
                {feeBearer === "RECIPIENT" && (
                  <p className="text-xs text-muted-foreground mt-1.5">
                    Vous payez les frais. L'envoyeur envoie le montant indiqué.
                  </p>
                )}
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
                      <FormLabel>Opérateur Mobile Money</FormLabel>
                      <FormControl>
                        <OperatorPicker
                          operators={operators}
                          operatorLabels={operatorLabels}
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Sélectionner un opérateur"
                          data-testid="select-operator"
                        />
                      </FormControl>
                      <FormDescription>
                        Le moyen sera vérifié lorsque vous validerez le dépôt.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {flow === "QMONEY" && (
                <Alert className="border-muted bg-muted/30">
                  <Info className="h-4 w-4 text-muted-foreground" />
                  <AlertTitle className="text-sm">Paiement QMoney</AlertTitle>
                  <AlertDescription className="text-muted-foreground text-sm mt-1">
                    Vous recevrez un OTP de QMoney pour confirmer votre transaction.
                  </AlertDescription>
                </Alert>
              )}

              {isAccountPeHostedNigeria && (
                <Alert className="border-primary/30 bg-primary/5">
                  <ExternalLink className="h-4 w-4 text-primary" />
                  <AlertTitle className="text-sm">Paiement par virement bancaire</AlertTitle>
                  <AlertDescription className="text-sm">
                    Après validation, vous serez redirigé vers la page de paiement sécurisée.
                  </AlertDescription>
                </Alert>
              )}

              {/* Téléphone */}
              {!isAccountPeHostedNigeria && (
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Numéro Mobile Money</FormLabel>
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
                      <FormDescription>Le numéro à débiter.</FormDescription>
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
                    <FormLabel>
                      {feeBearer === "SENDER"
                        ? `Montant à créditer dans votre wallet${currency ? ` (${currency})` : ""}`
                        : `Montant prélevé sur le téléphone${currency ? ` (${currency})` : ""}`}
                    </FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="1000" data-testid="input-amount" {...field} />
                    </FormControl>
                    {selectedCountry && (
                      <FormDescription>
                        Minimum : {depositMinimumAmount.toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR")} {selectedCountry.currency}
                      </FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              {requiresOtp && (
                <FormField
                  control={form.control}
                  name="omOtp"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {usesApiOtp
                          ? "Code de vérification"
                          : "Code de paiement"}
                      </FormLabel>
                      {usesApiOtp && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={afribaOtpSending || !form.watch("phone") || !amount}
                          onClick={() => void sendAfribapayOtp()}
                        >
                          {afribaOtpSending ? "Envoi en cours..." : afribaOtpSent ? "Renvoyer le code" : "Envoyer le code"}
                        </Button>
                      )}
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="numeric"
                          maxLength={8}
                          placeholder="Code reçu"
                          data-testid="input-otp"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        {usesApiOtp
                          ? "Demandez un code de vérification, puis saisissez-le ici."
                          : routeOtp?.ussdCode
                          ? <>Obtenez le code en composant <strong>{routeOtp.ussdCode}</strong>, puis saisissez-le ici.</>
                          : <>Suivez la procédure de vérification indiquée par votre opérateur.</>}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={depositMutation.isPending || !country || !operator || (requiresOtp && !form.watch("omOtp"))}
                data-testid="button-submit-deposit"
              >
                {depositMutation.isPending ? "Traitement en cours..." : "Voir le résumé"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>}

      <Dialog
        open={confirmationOpen}
        onOpenChange={(open) => {
          if (depositMutation.isPending) return;
          setConfirmationOpen(open);
          if (!open) setConfirmationBody(null);
        }}
      >
        <DialogContent className="sm:max-w-md" data-testid="dialog-summary-deposit">
          <DialogHeader>
            <DialogTitle>Résumé du dépôt</DialogTitle>
            <DialogDescription>Vérifiez les détails et les frais avant de confirmer.</DialogDescription>
          </DialogHeader>
          <div className="min-w-0 space-y-3 rounded-lg border border-border bg-muted/40 p-4">
            <TransactionSummaryRow
              label="Pays et opérateur"
              value={`${confirmationCountry?.name ?? "—"} · ${confirmationOperatorName || "—"}`}
              testId="country-operator"
            />
            <TransactionSummaryRow
              label="Montant demandé"
              value={formatCurrency(confirmationAmount, confirmationCountry?.currency ?? currency)}
              testId="requested-amount"
              amount
            />
            {feePreview ? (() => {
              const fee = Math.max(Math.round(confirmationAmount * feePreview.feeRate), 1);
              const phoneCharged = confirmationFeeBearer === "SENDER" ? confirmationAmount + fee : confirmationAmount;
              const walletCredit = confirmationFeeBearer === "SENDER"
                ? confirmationAmount
                : Math.max(confirmationAmount - fee, 0);
              return (
                <>
                  <TransactionSummaryRow
                    label="Montant prélevé sur le téléphone"
                    value={formatCurrency(phoneCharged, feePreview.currency)}
                    testId="phone-charge"
                    amount
                  />
                  <TransactionSummaryRow
                    label={
                      <>
                      Frais YookPay ({(feePreview.feeRate * 100).toFixed(1)}%)
                      {confirmationFeeBearer === "SENDER" ? " : à la charge de l'envoyeur" : " : à votre charge"}
                      </>
                    }
                    value={`− ${formatCurrency(fee, feePreview.currency)}`}
                    testId="fees"
                    amount
                    tone="negative"
                  />
                  <Separator />
                  <TransactionSummaryRow
                    label="Vous recevrez dans le wallet"
                    value={formatCurrency(walletCredit, feePreview.currency)}
                    testId="wallet-credit"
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
              disabled={depositMutation.isPending}
              data-testid="button-edit-deposit-summary"
              onClick={() => {
                setConfirmationOpen(false);
                setConfirmationBody(null);
              }}
            >
              Modifier
            </Button>
            <Button
              type="button"
              onClick={confirmDeposit}
              disabled={!confirmationBody || depositMutation.isPending}
              data-testid="button-confirm-deposit-summary"
            >
              {depositMutation.isPending ? "Traitement en cours..." : "Confirmer le dépôt"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
