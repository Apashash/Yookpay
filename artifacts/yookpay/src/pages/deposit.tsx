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
import { useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";
import { apiUrl } from "@/lib/api-url";
import { getOperatorFlow } from "@/lib/operator-flow";
import { Badge } from "@/components/ui/badge";
import { CountryPicker } from "@/components/country-picker";
import { YookPayLogo } from "@/components/yookpay-logo";
import { OperatorPicker } from "@/components/operator-picker";
import { NetworkPicker } from "@/components/network-picker";
import { PENDING_DEPOSIT_ACTIONS_KEY } from "@/components/pending-deposit-action";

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

function isInsufficientBalance(msg: string): boolean {
  const lower = msg.toLowerCase();
  return lower.includes("insufficient") || lower.includes("solde") ||
         lower.includes("balance") || lower.includes("fonds") || lower.includes("funds");
}

const COUNTDOWN_SECONDS = 8 * 60; // 8 minutes
const CIRCLE_RADIUS = 52;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

function formatMMSS(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Deposit() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const depositMutation = useCreateDeposit();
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

  // ─── Crypto deposit mode ──────────────────────────────────────────────────
  const [depositMode, setDepositMode] = useState<"mobile" | "crypto" | "card">("mobile");

  // ─── Card deposit (Maviance e-nkap) ───────────────────────────────────────
  const [cardCountry, setCardCountry] = useState("CM");
  const [cardAmount, setCardAmount] = useState("");
  const [cardLoading, setCardLoading] = useState(false);

  // e-nkap card collection only supports these currencies
  const CARD_CURRENCIES = ["XAF", "NGN", "USD", "EUR", "GBP", "CAD"];
  const cardCountries = COUNTRIES.filter((c) => CARD_CURRENCIES.includes(c.currency));

  const handleCardDeposit = async () => {
    const amt = parseFloat(cardAmount);
    if (!amt || amt < 100) {
      toast({ variant: "destructive", title: "Montant invalide", description: "Le montant minimum est de 100" });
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
      toast({ variant: "destructive", title: "Erreur", description: raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "") });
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
      toast({ variant: "destructive", title: "Erreur", description: raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "") });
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

  // Polling: check status every 3s until resolved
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
      toast({ title: "Confirmation impossible", description: message, variant: "destructive" });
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

  const [activeOps, setActiveOps] = useState<Record<string, {
    deposit: string[];
    withdrawal: string[];
    providers?: Record<string, string[]>;
  }> | null>(null);
  useEffect(() => {
    fetch(apiUrl("/api/services/available-operators"))
      .then((r) => r.json())
      .then((d: { available: Record<string, { deposit: string[]; withdrawal: string[]; providers?: Record<string, string[]> }> }) => setActiveOps(d.available))
      .catch(() => {});
  }, []);

  const selectedCountry = COUNTRIES.find((c) => c.code === country);
  const allOperators = selectedCountry?.operators ?? [];
  const operators = activeOps && country && activeOps[country]
    ? allOperators.filter((op) => activeOps[country].deposit.includes(op))
    : allOperators;
  const isAccountPeHostedNigeria = country === "NG" &&
    operator === "BANK_TRANSFER" &&
    Boolean(activeOps?.[country]?.providers?.["BANK_TRANSFER:DEPOSIT"]?.includes("ACCOUNTPE"));
  const flow = operator ? getOperatorFlow(operator, country) : null;
  const isPaydunyaRoute = Boolean(activeOps?.[country]?.providers?.[`${operator}:DEPOSIT`]?.includes("PAYDUNYA"));
  const requiresOtp = isPaydunyaRoute
    ? operator === "ORANGE" && ["CI", "BF"].includes(country)
    : flow === "OTP" && country !== "CM";

  useEffect(() => {
    form.setValue("operator", "");
    form.setValue("omOtp", "");
    setFeePreview(null);
    setPendingResult(null);
  }, [country]);

  useEffect(() => {
    form.setValue("omOtp", "");
  }, [operator]);

  const countryMinAmount = selectedCountry?.minAmount ?? 200;

  // Instant local recalculation using the cached rate when only amount changes
  useEffect(() => {
    if (!feePreview || !amount || amount < countryMinAmount) return;
    const feeAmount = Math.max(Math.round(amount * feePreview.feeRate), 1);
    const netAmount = Math.max(amount - feeAmount, 0);
    setFeePreview((prev) =>
      prev ? { ...prev, grossAmount: Number(amount), feeAmount: Number(feeAmount), netAmount: Number(netAmount) } : null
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
          type: "DEPOSIT",
        });
        if (active) setFeePreview(res as FeePreview);
      } catch { /* silent */ }
    }, 200);
    return () => { active = false; clearTimeout(id); };
  }, [amount, country, operator]);

  const onSubmit = (data: DepositFormValues) => {
    if (!isAccountPeHostedNigeria && (data.phone?.replace(/\D/g, "").length ?? 0) < 6) {
      form.setError("phone", { message: "Un numéro de téléphone valide est requis." });
      return;
    }
    // Validate against PixPay's per-country minimum amount
    const countryMin = selectedCountry?.minAmount ?? 200;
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
    const isCmOtp = !isPaydunyaRoute && flow === "OTP" && data.country === "CM";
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
          if (result.paymentLink) {
            window.location.assign(result.paymentLink);
            return;
          }
          if (result.pending) {
            const toastMessage =
              "Votre dépôt est en cours. Veuillez le valider avant son annulation par l’opérateur.";
            const hasOperatorAction = Boolean(
              result.smsLink ||
              result.actionLinks?.length ||
              result.qrCodeDataUrl ||
              result.flow === "QMONEY",
            );
            if (hasOperatorAction) {
              try {
                window.sessionStorage.setItem(
                  PENDING_DEPOSIT_ACTIONS_KEY,
                  JSON.stringify({
                    transactionId: result.transaction.id,
                    flow: result.flow,
                    smsLink: result.smsLink,
                    actionLinks: result.actionLinks,
                    qrCodeDataUrl: result.qrCodeDataUrl,
                  }),
                );
              } catch {
                setPendingResult(result);
                toast({ title: "Dépôt en cours", description: toastMessage });
                return;
              }
            }
            toast({
              title: "Dépôt en cours",
              description: toastMessage,
            });
            refreshWallet();
            void qc.invalidateQueries({ queryKey: getGetTransactionsQueryKey() });
            setLocation("/transactions");
          } else if (result.transaction.status === "FAILED") {
            toast({
              title: "Dépôt refusé",
              description: result.message ?? "L’opérateur a refusé le paiement.",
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
          const raw =
            (err as { error?: { message?: string } })?.error?.message ||
            (err as { message?: string })?.message ||
            "Une erreur s'est produite lors du traitement.";
          const msg = raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "");
          toast({ variant: "destructive", title: "Échec du dépôt", description: msg });
        },
      }
    );
  };

  const currency = feePreview?.currency ?? selectedCountry?.currency ?? "";
  const confirmationCountry = COUNTRIES.find((item) => item.code === String(confirmationBody?.country ?? ""));
  const confirmationOperator = String(confirmationBody?.operator ?? "");
  const confirmationAmount = Number(confirmationBody?.amount ?? 0);
  const confirmationFeeBearer: FeeBearer = confirmationBody?.feeBearer === "RECIPIENT" ? "RECIPIENT" : "SENDER";

  // Show pending / Wave result screen
  if (pendingResult) {
    const dashOffset = CIRCLE_CIRCUMFERENCE * (1 - timeLeft / COUNTDOWN_SECONDS);
    const circleColor =
      pollStatus === "SUCCESS" ? "#22c55e"
      : pollStatus === "FAILED" ? "#ef4444"
      : timeLeft > 240 ? "#22c55e"   // > 4 min → vert
      : timeLeft > 60  ? "#f59e0b"   // > 1 min → orange
      : "#ef4444";                    // ≤ 1 min → rouge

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
                ? "Dépôt confirmé !"
                : pollStatus === "FAILED"
                ? "Dépôt échoué"
                : "Confirmation en attente"}
            </CardTitle>
            <CardDescription>
              {pollStatus === "SUCCESS"
                ? "Votre wallet a été crédité avec succès."
                : pollStatus === "FAILED"
                ? failureReason && isInsufficientBalance(failureReason)
                  ? "Solde insuffisant sur votre compte Mobile Money. Rechargez votre compte et réessayez."
                  : failureReason
                  ? `Transaction refusée par l'opérateur : ${failureReason}. Votre wallet n'a pas été débité.`
                  : "La transaction a été refusée par l'opérateur. Votre wallet n'a pas été débité."
                : "Confirmez le paiement sur votre téléphone. Le statut se met à jour automatiquement."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">

            {/* The countdown appears only while the transaction is pending. */}
            {pollStatus === "PENDING" && (
              <div className="flex flex-col items-center gap-1 my-2">
                <svg width="140" height="140" viewBox="0 0 140 140">
                  <circle cx="70" cy="70" r={CIRCLE_RADIUS} fill="none" stroke="#e5e7eb" strokeWidth="8" />
                  <circle
                    cx="70" cy="70" r={CIRCLE_RADIUS}
                    fill="none"
                    stroke={circleColor}
                    strokeWidth="8"
                    strokeDasharray={CIRCLE_CIRCUMFERENCE}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    transform="rotate(-90 70 70)"
                    style={{ transition: "stroke-dashoffset 1s linear, stroke 0.5s ease" }}
                  />
                  <text x="70" y="66" textAnchor="middle" fontSize="22" fontWeight="bold" fill="currentColor">
                    {formatMMSS(timeLeft)}
                  </text>
                  <text x="70" y="84" textAnchor="middle" fontSize="10" fill="#9ca3af">restantes</text>
                </svg>
                <p className="text-xs text-muted-foreground text-center">Vérification automatique toutes les 3s</p>
              </div>
            )}

            {/* Safe navigation notice */}
            {pollStatus === "PENDING" && (
              <Alert className="border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20">
                <Info className="h-4 w-4 text-emerald-600" />
                <AlertTitle className="text-emerald-700 dark:text-emerald-300 text-sm">Vous pouvez quitter cette page</AlertTitle>
                <AlertDescription className="text-emerald-600 dark:text-emerald-400 text-xs mt-0.5">
                  Votre paiement continuera d'être traité en arrière-plan. Consultez vos transactions pour suivre l'état.
                </AlertDescription>
              </Alert>
            )}

            {/* PixPay redirect / operator link */}
            {pollStatus === "PENDING" && pendingResult.smsLink && (
              <Alert className="border-border bg-muted/40">
                <ExternalLink className="h-4 w-4 text-primary-ink" />
                <AlertTitle className="text-foreground">
                  {pendingResult.flow === "WAVE" ? "Paiement Wave requis" : "Continuer avec l’opérateur"}
                </AlertTitle>
                <AlertDescription className="text-muted-foreground mt-2">
                  <p className="mb-3">
                    {pendingResult.flow === "WAVE"
                      ? "Ouvrez le lien ci-dessous pour finaliser votre paiement Wave."
                      : "Ouvrez le lien ci-dessous pour finaliser votre paiement."}
                  </p>
                  <a
                    href={pendingResult.smsLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors"
                  >
                    <ExternalLink className="h-4 w-4" />
                    {pendingResult.flow === "WAVE" ? "Payer avec Wave" : "Continuer le paiement"}
                  </a>
                </AlertDescription>
              </Alert>
            )}

            {pollStatus === "PENDING" && pendingResult.qrCodeDataUrl && (
              <Alert className="border-border bg-muted/40">
                <Info className="h-4 w-4 text-primary" />
                <AlertTitle>Scannez le QR code de paiement</AlertTitle>
                <AlertDescription className="mt-3 flex justify-center">
                  <img
                    src={pendingResult.qrCodeDataUrl}
                    alt="QR code de paiement Mobile Money"
                    className="h-48 w-48 rounded-lg bg-white p-2"
                  />
                </AlertDescription>
              </Alert>
            )}

            {pollStatus === "PENDING" && Boolean(pendingResult.actionLinks?.length) && (
              <Alert className="border-border bg-muted/40">
                <ExternalLink className="h-4 w-4 text-primary" />
                <AlertTitle>Continuer avec l’opérateur</AlertTitle>
                <AlertDescription className="mt-2 flex flex-wrap gap-2">
                  {pendingResult.actionLinks?.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      <ExternalLink className="h-4 w-4" />
                      {link.label}
                    </a>
                  ))}
                </AlertDescription>
              </Alert>
            )}

            {pollStatus === "PENDING" && pendingResult.flow === "SOFTPAY" && (
              <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
                <Info className="h-4 w-4 text-amber-600" />
                <AlertTitle className="text-amber-700 dark:text-amber-300">Paiement Mobile Money en cours</AlertTitle>
                <AlertDescription className="text-amber-600 dark:text-amber-400">
                  {pendingResult.message ?? "Confirmez la demande sur votre téléphone. Le statut se met à jour automatiquement."}
                </AlertDescription>
              </Alert>
            )}

            {pollStatus === "PENDING" && pendingResult.flow === "QMONEY" && (
              <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
                <Info className="h-4 w-4 text-amber-600" />
                <AlertTitle className="text-amber-700 dark:text-amber-300">Confirmez avec le code QMoney</AlertTitle>
                <AlertDescription className="space-y-3 text-amber-700 dark:text-amber-300">
                  {qmoneyConfirmed ? (
                    <p>Code transmis. La page vérifie le résultat auprès de l’opérateur.</p>
                  ) : (
                    <>
                      <p>Saisissez le code reçu de QMoney pour confirmer cette transaction.</p>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          value={qmoneyOtp}
                          onChange={(event) => setQmoneyOtp(event.target.value)}
                          placeholder="Code QMoney"
                          aria-label="Code de confirmation QMoney"
                          className="bg-background"
                        />
                        <Button
                          type="button"
                          onClick={confirmQmoneyOtp}
                          disabled={!qmoneyOtp.trim() || qmoneyConfirming}
                          className="shrink-0"
                        >
                          {qmoneyConfirming ? "Confirmation…" : "Confirmer"}
                        </Button>
                      </div>
                    </>
                  )}
                </AlertDescription>
              </Alert>
            )}

            {/* Standard / OTP instructions */}
            {pollStatus === "PENDING" && !pendingResult.smsLink && pendingResult.flow === "STANDARD" && (
              <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
                <Info className="h-4 w-4 text-amber-600" />
                <AlertTitle className="text-amber-700 dark:text-amber-300">Confirmation Mobile Money requise</AlertTitle>
                <AlertDescription className="text-amber-600 dark:text-amber-400">
                  Vous allez recevoir une invitation SMS ou USSD de votre opérateur. Confirmez pour finaliser le dépôt.
                </AlertDescription>
              </Alert>
            )}

            {pollStatus === "PENDING" && !pendingResult.smsLink && pendingResult.flow === "OTP" && (
              <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20">
                <Info className="h-4 w-4 text-amber-600" />
                <AlertTitle className="text-amber-700 dark:text-amber-300">Transaction Orange Money en attente</AlertTitle>
                <AlertDescription className="text-amber-600 dark:text-amber-400 space-y-1">
                  <p>Vous recevrez une notification sur votre téléphone. Entrez votre code PIN pour confirmer la transaction.</p>
                  <p className="text-xs opacity-80">Si vous ne recevez pas la notification, composez le code USSD de votre opérateur pour confirmer manuellement.</p>
                </AlertDescription>
              </Alert>
            )}

            {/* Transaction summary */}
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
                <span className="font-medium">{OPERATOR_LABELS[operator] ?? operator}</span>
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
    <div className="max-w-2xl mx-auto space-y-4">

      {/* ── Mode Toggle ── */}
      <div className="flex rounded-xl border border-input overflow-hidden bg-muted/40 p-1 gap-1">
        <button type="button" onClick={() => { setDepositMode("mobile"); setCryptoResult(null); }}
          className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all ${depositMode === "mobile" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
          Mobile Money
        </button>
        <button type="button" onClick={() => setDepositMode("card")}
          className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${depositMode === "card" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
          <span>Carte</span>
          <Badge className={`text-[10px] px-1.5 py-0 ${depositMode === "card" ? "bg-primary-foreground/10 text-primary-foreground border-primary-foreground/20" : "bg-muted text-muted-foreground border-border"}`}>Visa / MC</Badge>
        </button>
        <button type="button" onClick={() => setDepositMode("crypto")}
          className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-2 ${depositMode === "crypto" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
          <span>Dépôt Crypto</span>
          <Badge className={`text-[10px] px-1.5 py-0 ${depositMode === "crypto" ? "bg-primary-foreground/10 text-primary-foreground border-primary-foreground/20" : "bg-primary/15 text-primary-ink border-primary/30"}`}>USDT</Badge>
        </button>
      </div>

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
                options={cardCountries}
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
              <Input type="number" min={100} step={1} placeholder="Minimum 100"
                value={cardAmount} onChange={(e) => setCardAmount(e.target.value)} />
              <p className="text-xs text-muted-foreground mt-1">Minimum : 100 {COUNTRIES.find((c) => c.code === cardCountry)?.currency ?? ""}</p>
            </div>
            <Alert className="border-border bg-muted/40">
              <Info className="h-4 w-4 text-primary-ink" />
              <AlertTitle className="text-foreground text-sm">Paiement sécurisé</AlertTitle>
              <AlertDescription className="text-muted-foreground text-xs mt-1">
                Vous serez redirigé vers la page de paiement sécurisée e-nkap (Maviance) pour saisir vos informations de carte. Une fois le paiement confirmé, votre wallet sera crédité automatiquement.
              </AlertDescription>
            </Alert>
            <Button className="w-full font-bold" onClick={handleCardDeposit} disabled={cardLoading || !cardAmount}>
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

                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => { setCryptoResult(null); setCryptoAmountUsdt(cryptoMinAmount.toString()); setCryptoPollStatus("waiting"); }}>
                    Nouveau dépôt
                  </Button>
                  <Button variant="outline" className="flex-1" onClick={() => setLocation("/dashboard")}>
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
                        options={COUNTRIES}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder="Sélectionner un pays"
                        data-testid="select-country"
                      />
                    </FormControl>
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
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Sélectionner un opérateur"
                          data-testid="select-operator"
                        />
                      </FormControl>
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
                    Après validation, vous serez redirigé vers la page sécurisée de paiement AccountPe.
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

              {/* Le code OTP Orange Money est envoyé automatiquement au Cameroun. */}
              {requiresOtp && (
                <FormField
                  control={form.control}
                  name="omOtp"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Code de paiement Orange Money</FormLabel>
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
                        {isPaydunyaRoute
                          ? country === "CI"
                            ? <>Générez le code dans Orange Money avec <strong>#144*82#</strong>, puis saisissez-le ici.</>
                            : "Saisissez le code de paiement Orange Money demandé par l’opérateur."
                          : <>Code obtenu en composant <strong>#144*82#</strong>.</>}
                      </FormDescription>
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
          <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-muted-foreground">Pays et opérateur</span>
              <span className="text-right font-medium">
                {confirmationCountry?.name ?? "—"} · {(OPERATOR_LABELS[confirmationOperator] ?? confirmationOperator) || "—"}
              </span>
            </div>
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-muted-foreground">Montant demandé</span>
              <span className="font-medium">{formatCurrency(confirmationAmount, confirmationCountry?.currency ?? currency)}</span>
            </div>
            {feePreview ? (() => {
              const fee = Math.max(Math.round(confirmationAmount * feePreview.feeRate), 1);
              const phoneCharged = confirmationFeeBearer === "SENDER" ? confirmationAmount + fee : confirmationAmount;
              const walletCredit = confirmationFeeBearer === "SENDER"
                ? confirmationAmount
                : Math.max(confirmationAmount - fee, 0);
              return (
                <>
                  <div className="flex justify-between gap-4 text-sm">
                    <span className="text-muted-foreground">Montant prélevé sur le téléphone</span>
                    <span className="text-right">{formatCurrency(phoneCharged, feePreview.currency)}</span>
                  </div>
                  <div className="flex justify-between gap-4 text-sm">
                    <span className="text-muted-foreground">
                      Frais YookPay ({(feePreview.feeRate * 100).toFixed(1)}%)
                      {confirmationFeeBearer === "SENDER" ? " : à la charge de l'envoyeur" : " : à votre charge"}
                    </span>
                    <span className="text-right text-rose-500">− {formatCurrency(fee, feePreview.currency)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between gap-4 font-semibold">
                    <span>Vous recevrez dans le wallet</span>
                    <span className="text-right text-emerald-600">{formatCurrency(walletCredit, feePreview.currency)}</span>
                  </div>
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
