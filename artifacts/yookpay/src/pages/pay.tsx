import { useEffect, useState, useCallback } from "react";
import { useRoute } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiUrl } from "@/lib/api-url";
import {
  CARD_PAYMENT_COUNTRIES,
  PAYMENT_LINK_COUNTRIES,
  OPERATOR_LABELS,
} from "@/lib/countries";
import { getOperatorFlow } from "@/lib/operator-flow";
import { formatCurrency } from "@/lib/format";
import { sanitizeProviderNames } from "@/lib/public-messages";
import { YookPayLogo } from "@/components/yookpay-logo";
import { CountryPicker } from "@/components/country-picker";
import { OperatorPicker } from "@/components/operator-picker";
import { NetworkPicker } from "@/components/network-picker";
import { PaymentModeSelector, type PaymentMode } from "@/components/payment-mode-selector";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Loader2, ShieldCheck, Clock, CheckCircle2, XCircle, Link2,
  AlertTriangle, Copy, Check, Info, ExternalLink,
} from "lucide-react";
import { ThemeControls } from "@/components/theme-toggle";

// ─── Types ────────────────────────────────────────────────────────────────────

type LinkData = {
  token: string;
  title: string;
  description: string | null;
  photoData: string | null;
  priceType: "FIXED" | "FREE";
  priceAmount: number | null;
  currency: string | null;
  countries: string[];
  merchantName: string | null;
};

type PollStatus  = "PENDING" | "SUCCESS" | "FAILED";

type MobileResult = {
  txId: number;
  flow: string;
  smsLink?: string | null;
  pending?: boolean;
  message?: string;
  actionLinks?: Array<{ label: string; url: string }>;
  qrCodeDataUrl?: string | null;
};

function isInsufficientBalance(msg: string): boolean {
  const lower = msg.toLowerCase();
  return lower.includes("insufficient") || lower.includes("solde") ||
         lower.includes("balance") || lower.includes("fonds") || lower.includes("funds");
}

type CryptoResult = {
  txId:       number;
  payAddress: string;
  payMemo?:   string | null;
  payAmount:  string;
  payCurrency: string;
  network:    string;
  paymentIntentId: string;
  expiresAt?: string | null;
  message:    string;
};

const COUNTDOWN_SECONDS = 8 * 60;
const CIRCLE_R          = 52;
const CIRCLE_C          = 2 * Math.PI * CIRCLE_R;

function pad2(n: number) { return String(n).padStart(2, "0"); }
function formatMMSS(s: number) { return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`; }

// ─── Component ────────────────────────────────────────────────────────────────

export default function Pay() {
  const [, params] = useRoute("/pay/:token");
  const token = params?.token ?? "";
  const { toast } = useToast();

  // Link loading
  const [linkData,    setLinkData]    = useState<LinkData | null>(null);
  const [linkError,   setLinkError]   = useState<string | null>(null);
  const [linkLoading, setLinkLoading] = useState(true);

  // Mode
  const [payMode, setPayMode] = useState<PaymentMode>("mobile");

  // ── Mobile form ──
  const [country,    setCountry]    = useState("");
  const [customerName, setCustomerName] = useState("");
  const [email,      setEmail]      = useState("");
  const [operator,   setOperator]   = useState("");
  const [phone,      setPhone]      = useState("");
  const [amount,     setAmount]     = useState("");
  const [omOtp,      setOmOtp]      = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [afribaOtpSending, setAfribaOtpSending] = useState(false);
  const [afribaOtpSent, setAfribaOtpSent] = useState(false);

  // ── Mobile result ──
  const [mobileResult, setMobileResult] = useState<MobileResult | null>(null);
  const [pollStatus,   setPollStatus]   = useState<PollStatus>("PENDING");
  const [timeLeft,     setTimeLeft]     = useState(COUNTDOWN_SECONDS);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  // ── Card form (Maviance e-nkap) ──
  const [cardAmount,  setCardAmount]  = useState("");
  const [cardLoading, setCardLoading] = useState(false);

  // ── Crypto form ──
  const [cryptoMinUsdt]  = useState(1);
  const [cryptoAmount,   setCryptoAmount]   = useState("1");
  const [cryptoNetworkCode, setCryptoNetworkCode] = useState("");
  const [cryptoNetworks, setCryptoNetworks] = useState<Array<{ assetCode: string; label: string }>>([]);
  const [cryptoNetworksLoading, setCryptoNetworksLoading] = useState(true);
  const [cryptoNetworksError, setCryptoNetworksError] = useState(false);
  const [cryptoResult,   setCryptoResult]   = useState<CryptoResult | null>(null);
  const [cryptoLoading,  setCryptoLoading]  = useState(false);
  const [cryptoPoll,     setCryptoPoll]     = useState<"waiting" | "success" | "failed">("waiting");
  const [copied,         setCopied]         = useState(false);

  // ── Active operators from admin config ──
  const [activeOps, setActiveOps] = useState<Record<string, {
    countryName: string;
    countryFlag: string | null;
    operatorNames: Record<string, string>;
    deposit: string[];
    withdrawal: string[];
    otp?: Record<string, { required: boolean; mode: string | null; ussdCode: string | null }>;
    bankTransfer?: string[];
    beneficiaryName?: string[];
  }> | null>(null);
  const [activeOpsError, setActiveOpsError] = useState(false);
  const [activeOpsAttempt, setActiveOpsAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setActiveOps(null);
    setActiveOpsError(false);
    if (!token) return () => { active = false; };
    fetch(apiUrl(`/api/payment-links/public/${encodeURIComponent(token)}/operators`))
      .then((r) => {
        if (!r.ok) throw new Error("Unable to load payment options");
        return r.json();
      })
      .then((d: { available: Record<string, {
        countryName: string;
        countryFlag: string | null;
        operatorNames: Record<string, string>;
        deposit: string[];
        withdrawal: string[];
        otp?: Record<string, { required: boolean; mode: string | null; ussdCode: string | null }>;
        bankTransfer: string[];
        beneficiaryName: string[];
      }> }) => {
        if (active) {
          setActiveOps(d.available);
          setActiveOpsError(false);
        }
      })
      .catch(() => {
        if (active) {
          setActiveOps({});
          setActiveOpsError(true);
        }
      });
    return () => { active = false; };
  }, [token, activeOpsAttempt]);

  useEffect(() => {
    let active = true;
    fetch(apiUrl("/api/transactions/crypto-min-amount"))
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load crypto networks");
        return response.json() as Promise<{ networks: Array<{ assetCode: string; label: string }> }>;
      })
      .then((response) => {
        if (!active) return;
        if (!Array.isArray(response.networks) || response.networks.length === 0) {
          throw new Error("No USDT networks returned");
        }
        setCryptoNetworks(response.networks);
        setCryptoNetworksError(false);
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

  // ── Derived ──
  const linkCountries = PAYMENT_LINK_COUNTRIES.filter((item) =>
    !linkData?.countries?.length || linkData.countries.includes(item.code),
  ).map((item) => ({
    ...item,
    name: activeOps?.[item.code]?.countryName ?? item.name,
    flag: activeOps?.[item.code]?.countryFlag ?? item.flag,
  }));
  const operatorAvailabilityResolved = activeOps !== null && !activeOpsError;
  const mobileCountryOptions = linkCountries.map((item) => {
    const hasDepositRoute = (activeOps?.[item.code]?.deposit.length ?? 0) > 0;
    const unavailable = activeOpsError || (operatorAvailabilityResolved && !hasDepositRoute);
    return {
      ...item,
      disabled: unavailable,
      extraLabel: unavailable ? "Indisponible" : undefined,
    };
  });
  const availableCountries = mobileCountryOptions.filter((item) => !item.disabled);
  const cardCountryOptions = mobileCountryOptions.filter((country) =>
    CARD_PAYMENT_COUNTRIES.some((cardCountry) => cardCountry.code === country.code),
  );
  const cardCountries = cardCountryOptions.filter((country) => !country.disabled);
  const selectedCountryBase = PAYMENT_LINK_COUNTRIES.find((c) => c.code === country);
  const selectedCountry = selectedCountryBase && activeOps?.[country]
    ? {
        ...selectedCountryBase,
        name: activeOps[country].countryName,
        flag: activeOps[country].countryFlag ?? selectedCountryBase.flag,
      }
    : selectedCountryBase;
  const availableOperators = country ? activeOps?.[country]?.deposit ?? [] : [];
  const flow = operator ? getOperatorFlow(operator, country) : null;
  const routeOtp = country && operator
    ? activeOps?.[country]?.otp?.[`${operator}:DEPOSIT`]
    : undefined;
  const requiresOtp = routeOtp ? routeOtp.required : flow === "OTP" && country !== "CM";
  const usesApiOtp = routeOtp?.mode === "API";
  const cardSelectedCountry = selectedCountry;

  const handleCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = linkData?.priceType === "FIXED" && linkData.priceAmount
      ? linkData.priceAmount
      : parseFloat(cardAmount);
    if (!country || !customerName.trim() || !email.trim() || !amt || amt < 100) {
      toast({ variant: "destructive", title: "Formulaire incomplet", description: "Le nom, l’e-mail, le pays et le montant sont obligatoires." });
      return;
    }
    setCardLoading(true);
    try {
      const res = await fetch(apiUrl(`/api/payment-links/public/${token}/pay-card`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amt,
          country,
          customerName: customerName.trim(),
          email: email.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          variant: "destructive",
          title: "Erreur",
          description: sanitizeProviderNames(
            data?.message,
            "Paiement par carte impossible.",
          ),
        });
        return;
      }
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else {
        toast({ variant: "destructive", title: "Erreur", description: "Aucune page de paiement retournée." });
      }
    } catch {
      toast({ variant: "destructive", title: "Erreur réseau", description: "Vérifiez votre connexion et réessayez." });
    } finally {
      setCardLoading(false);
    }
  };

  // ── Load link ──
  useEffect(() => {
    if (!token) return;
    fetch(apiUrl(`/api/payment-links/public/${token}`))
      .then(async (r) => {
        if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.message ?? "Lien introuvable"); }
        return r.json();
      })
      .then((data: LinkData) => {
        setLinkData(data);
        if (data.priceAmount) setAmount(String(data.priceAmount));
        const firstCountry = PAYMENT_LINK_COUNTRIES.find(
          (candidate) => !data.countries.length || data.countries.includes(candidate.code)
        );
        setCountry(firstCountry?.code ?? "");
      })
      .catch((e: Error) => setLinkError(e.message))
      .finally(() => setLinkLoading(false));
  }, [token]);

  useEffect(() => {
    const returnedTxId = new URLSearchParams(window.location.search).get("tx");
    const parsedTxId = Number(returnedTxId);
    if (Number.isSafeInteger(parsedTxId) && parsedTxId > 0) {
      setMobileResult({ txId: parsedTxId, flow: "SOFTPAY", pending: true });
    }
  }, [token]);

  // ── Reset operator on country change ──
  useEffect(() => { setOperator(""); setOmOtp(""); setAfribaOtpSent(false); }, [country]);
  useEffect(() => { setOmOtp(""); setAfribaOtpSent(false); }, [operator]);

  // ── Pre-fill amount for fixed-price links ──
  useEffect(() => {
    if (linkData?.priceType === "FIXED" && linkData.priceAmount) setAmount(String(linkData.priceAmount));
  }, [linkData, country]);

  // ── Mobile countdown + poll ──
  useEffect(() => {
    if (!mobileResult?.pending) return;
    setPollStatus("PENDING");
    setTimeLeft(COUNTDOWN_SECONDS);

    const timer = setInterval(() => setTimeLeft((t) => (t <= 1 ? (clearInterval(timer), 0) : t - 1)), 1000);

    const poll = setInterval(async () => {
      try {
        const r = await fetch(apiUrl(`/api/payment-links/public/tx/${mobileResult.txId}`), {
          headers: { "X-Payment-Link-Token": token },
        });
        const d = await r.json() as { status: string; failureReason?: string | null };
        if (d.status === "SUCCESS") { setPollStatus("SUCCESS"); clearInterval(poll); clearInterval(timer); }
        else if (d.status === "FAILED") {
          setFailureReason(
            d.failureReason
              ? sanitizeProviderNames(d.failureReason, "La transaction a échoué.")
              : null,
          );
          setPollStatus("FAILED");
          clearInterval(poll);
          clearInterval(timer);
        }
      } catch { /* silent */ }
    // Maviance recommends at most one verifytx call every 10 seconds per
    // transaction. This endpoint may perform that provider check.
    }, 10_000);

    return () => { clearInterval(timer); clearInterval(poll); };
  }, [mobileResult]);

  // ── Crypto poll ──
  useEffect(() => {
    if (!cryptoResult) return;
    const poll = setInterval(async () => {
      try {
        const r = await fetch(apiUrl(`/api/payment-links/public/tx/${cryptoResult.txId}`), {
          headers: { "X-Payment-Link-Token": token },
        });
        const d = await r.json() as { status: string };
        if (d.status === "SUCCESS") { setCryptoPoll("success"); clearInterval(poll); }
        else if (d.status === "FAILED") { setCryptoPoll("failed"); clearInterval(poll); }
      } catch { /* silent */ }
    }, 10_000);
    return () => clearInterval(poll);
  }, [cryptoResult]);

  const handleCopyAddress = useCallback((text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  const sendAfribapayOtp = async () => {
    const parsedAmount = Number(amount);
    if (!country || !operator || !phone || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast({ variant: "destructive", title: "Informations requises", description: "Saisissez le montant et le numéro avant de demander le code." });
      return;
    }
    setAfribaOtpSending(true);
    try {
      const csrfResponse = await fetch(apiUrl("/api/auth/csrf"), {
        credentials: "include",
      });
      const csrfData = await csrfResponse.json() as { csrfToken?: unknown; message?: string };
      if (!csrfResponse.ok || typeof csrfData.csrfToken !== "string") {
        throw new Error(csrfData.message ?? "Impossible d'initialiser la protection de la requête.");
      }

      const response = await fetch(apiUrl(`/api/payment-links/public/${token}/afribapay/otp`), {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfData.csrfToken,
        },
        body: JSON.stringify({ amount: parsedAmount, country, operator, phone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message ?? "Le code n’a pas pu être envoyé.");
      setAfribaOtpSent(true);
      toast({ title: "Code envoyé", description: "Saisissez le code reçu sur votre téléphone." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Envoi impossible",
        description: sanitizeProviderNames(
          error instanceof Error ? error.message : undefined,
          "Le code n’a pas pu être envoyé.",
        ),
      });
    } finally {
      setAfribaOtpSending(false);
    }
  };

  // ── Submit mobile ──
  const handleMobileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!country || !customerName.trim() || !email.trim() || !operator || !phone || !amount) {
      toast({ variant: "destructive", title: "Tous les champs sont requis" });
      return;
    }
    if (requiresOtp && !omOtp) {
      toast({
        variant: "destructive",
        title: "Code OTP requis",
        description: usesApiOtp
          ? "Demandez un code de vérification puis saisissez-le."
          : "Saisissez le code de paiement demandé par votre opérateur.",
      });
      return;
    }
    setSubmitting(true);
    try {
      const otpToSend = requiresOtp ? omOtp || undefined : undefined;
      const r = await fetch(apiUrl(`/api/payment-links/public/${token}/pay`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount:    parseFloat(amount),
          country,
          operator,
          phone,
          customerName: customerName.trim(),
          email:     email.trim(),
          feeBearer: "RECIPIENT",
          omOtp:     otpToSend,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        toast({
          variant: "destructive",
          title: "Paiement échoué",
          description: sanitizeProviderNames(data.message, "Le paiement a échoué."),
        });
        return;
      }
      if (data.paymentLink) {
        window.location.assign(data.paymentLink);
        return;
      }
      const mr: MobileResult = {
        txId: data.transaction.id,
        flow: data.flow,
        smsLink: data.smsLink,
        pending: data.pending !== false,
        message: data.message,
        actionLinks: Array.isArray(data.actionLinks) ? data.actionLinks : [],
        qrCodeDataUrl: data.qrCodeDataUrl ?? null,
      };
      setMobileResult(mr);
      if (data.transaction.status === "SUCCESS") setPollStatus("SUCCESS");
      else if (data.transaction.status === "FAILED") {
        setFailureReason(
          data.transaction.failureReason
            ? sanitizeProviderNames(data.transaction.failureReason, "La transaction a échoué.")
            : null,
        );
        setPollStatus("FAILED");
      }
      if (data.smsLink || mr.actionLinks?.length) {
        toast({ title: "Paiement initié", description: "Utilisez le lien de l’opérateur pour finaliser le paiement." });
      }
    } catch {
      toast({ variant: "destructive", title: "Erreur réseau", description: "Impossible de joindre le serveur." });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Submit crypto ──
  const handleCryptoSubmit = async () => {
    const amt = Number(cryptoAmount);
    if (!customerName.trim() || !email.trim()) {
      toast({ variant: "destructive", title: "Formulaire incomplet", description: "Le nom et l’e-mail sont obligatoires." });
      return;
    }
    if (!amt || amt < cryptoMinUsdt) {
      toast({ variant: "destructive", title: "Montant invalide", description: `Minimum ${cryptoMinUsdt} USDT` });
      return;
    }
    if (!cryptoNetworkCode) {
      toast({ variant: "destructive", title: "Réseau requis", description: "Sélectionnez le réseau USDT." });
      return;
    }
    setCryptoLoading(true);
    try {
      const r = await fetch(apiUrl(`/api/payment-links/public/${token}/pay-crypto`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountUsdt: cryptoAmount,
          customerName: customerName.trim(),
          email: email.trim(),
          networkCode: cryptoNetworkCode,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        const msg = sanitizeProviderNames(data.message, "Le paiement crypto a échoué.");
        toast({ variant: "destructive", title: "Erreur", description: msg });
        return;
      }
      setCryptoResult(data as CryptoResult);
      setCryptoPoll("waiting");
    } catch {
      toast({ variant: "destructive", title: "Erreur réseau", description: "Impossible de joindre le serveur." });
    } finally {
      setCryptoLoading(false);
    }
  };

  // ────────────────────────────────────────────────────────────────────────────
  // Render states
  // ────────────────────────────────────────────────────────────────────────────

  if (linkLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (linkError || !linkData) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 p-6 text-center">
        <AlertTriangle className="w-12 h-12 text-destructive" />
        <h1 className="text-xl font-bold">Lien introuvable</h1>
        <p className="text-muted-foreground text-sm max-w-sm">{linkError ?? "Ce lien de paiement n'existe pas ou a expiré."}</p>
        <YookPayLogo size="sm" className="mt-4 opacity-50" />
      </div>
    );
  }

  // ── Mobile pending / result ──
  if (mobileResult) {
    if (pollStatus === "SUCCESS") {
      return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 p-6 text-center">
          <CheckCircle2 className="w-16 h-16 text-emerald-500" />
          <h1 className="text-2xl font-bold text-emerald-500">Paiement réussi !</h1>
          <p className="text-muted-foreground text-sm max-w-sm">
            Votre paiement pour <strong>{linkData.title}</strong> a bien été reçu. Merci !
          </p>
          <YookPayLogo size="sm" className="mt-6 opacity-60" />
        </div>
      );
    }
    if (pollStatus === "FAILED") {
      const isInsufficient = failureReason ? isInsufficientBalance(failureReason) : false;
      return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 p-6 text-center">
          <XCircle className="w-16 h-16 text-destructive" />
          <h1 className="text-2xl font-bold">Paiement échoué</h1>
          {isInsufficient ? (
            <p className="text-muted-foreground text-sm max-w-sm">
              Solde insuffisant sur votre compte Mobile Money. Rechargez votre compte et réessayez.
            </p>
          ) : failureReason ? (
            <p className="text-muted-foreground text-sm max-w-sm">
              Transaction refusée par l'opérateur : {sanitizeProviderNames(failureReason, "La transaction a été refusée.")}. Votre téléphone n'a pas été débité.
            </p>
          ) : (
            <p className="text-muted-foreground text-sm max-w-sm">
              La transaction a été refusée par l'opérateur. Votre téléphone n'a pas été débité.
            </p>
          )}
          <Button onClick={() => { setMobileResult(null); setPollStatus("PENDING"); setTimeLeft(COUNTDOWN_SECONDS); setFailureReason(null); }}>
            Réessayer
          </Button>
        </div>
      );
    }

    // Pending countdown
    const dashOffset = CIRCLE_C * (1 - timeLeft / COUNTDOWN_SECONDS);
    const circleColor =
      timeLeft > 240 ? "#22c55e"
      : timeLeft > 60 ? "#f59e0b"
      : "#ef4444";

    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-5 p-6 text-center max-w-sm mx-auto">
        <h2 className="text-xl font-bold">Confirmation en attente</h2>

        <svg width="140" height="140" viewBox="0 0 140 140">
          <circle cx="70" cy="70" r={CIRCLE_R} fill="none" stroke="hsl(var(--border))" strokeWidth="8" />
          <circle cx="70" cy="70" r={CIRCLE_R} fill="none"
            stroke={circleColor} strokeWidth="8"
            strokeDasharray={CIRCLE_C}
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

        {mobileResult.smsLink && (
          <Alert className="border-border bg-muted/40 text-left w-full">
            <ExternalLink className="h-4 w-4 text-primary-ink" />
            <AlertTitle className="text-foreground">
              {mobileResult.flow === "WAVE" ? "Paiement Wave requis" : "Continuer avec l’opérateur"}
            </AlertTitle>
            <AlertDescription className="text-muted-foreground mt-2">
              <a href={mobileResult.smsLink} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors">
                <ExternalLink className="h-4 w-4" />
                {mobileResult.flow === "WAVE" ? "Payer avec Wave" : "Continuer le paiement"}
              </a>
            </AlertDescription>
          </Alert>
        )}

        {mobileResult.qrCodeDataUrl && (
          <Alert className="border-border bg-muted/40 text-left w-full">
            <Info className="h-4 w-4 text-primary" />
            <AlertTitle>Scannez le QR code de paiement</AlertTitle>
            <AlertDescription className="mt-3 flex justify-center">
              <img
                src={mobileResult.qrCodeDataUrl}
                alt="QR code de paiement Mobile Money"
                className="h-48 w-48 rounded-lg bg-white p-2"
              />
            </AlertDescription>
          </Alert>
        )}

        {Boolean(mobileResult.actionLinks?.length) && (
          <Alert className="border-border bg-muted/40 text-left w-full">
            <ExternalLink className="h-4 w-4 text-primary-ink" />
            <AlertTitle>Continuer avec l’opérateur</AlertTitle>
            <AlertDescription className="mt-2 flex flex-wrap gap-2">
              {mobileResult.actionLinks?.map((link) => (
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

        {mobileResult.flow === "SOFTPAY" && (
          <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20 text-left w-full">
            <Info className="h-4 w-4 text-amber-600" />
            <AlertTitle className="text-amber-700 dark:text-amber-300">Paiement Mobile Money en cours</AlertTitle>
            <AlertDescription className="text-amber-600 dark:text-amber-400 text-xs">
              {sanitizeProviderNames(
                mobileResult.message,
                "Confirmez la demande sur votre téléphone. Cette page vérifie automatiquement le statut.",
              )}
            </AlertDescription>
          </Alert>
        )}

        {!mobileResult.smsLink && mobileResult.flow === "STANDARD" && (
          <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20 text-left w-full">
            <Info className="h-4 w-4 text-amber-600" />
            <AlertTitle className="text-amber-700 dark:text-amber-300">Confirmation Mobile Money requise</AlertTitle>
            <AlertDescription className="text-amber-600 dark:text-amber-400 text-xs">
              Vous allez recevoir une invitation SMS ou USSD de votre opérateur. Confirmez pour finaliser.
            </AlertDescription>
          </Alert>
        )}

        {!mobileResult.smsLink && mobileResult.flow === "OTP" && (
          <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20 text-left w-full">
            <Info className="h-4 w-4 text-amber-600" />
            <AlertTitle className="text-amber-700 dark:text-amber-300">Transaction Orange Money en attente</AlertTitle>
            <AlertDescription className="text-amber-600 dark:text-amber-400 text-xs">
              Vous recevrez une notification sur votre téléphone, entrez votre PIN pour confirmer.
            </AlertDescription>
          </Alert>
        )}

        <div className="bg-muted rounded-lg p-4 space-y-2 w-full text-left">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Opérateur</span>
            <span className="font-medium">{activeOps?.[country]?.operatorNames?.[operator] ?? OPERATOR_LABELS[operator] ?? operator}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Montant</span>
            <span className="font-medium">{formatCurrency(parseFloat(amount), selectedCountry?.currency ?? "")}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          Paiement sécurisé par YookPay
        </div>
      </div>
    );
  }

  // ── Crypto success ──
  if (cryptoResult && cryptoPoll === "success") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 p-6 text-center">
        <CheckCircle2 className="w-16 h-16 text-emerald-500" />
        <h1 className="text-2xl font-bold text-emerald-500">Paiement USDT confirmé !</h1>
        <p className="text-muted-foreground text-sm max-w-sm">
          Votre paiement USDT pour <strong>{linkData.title}</strong> a été confirmé. Merci !
        </p>
        <YookPayLogo size="sm" className="mt-6 opacity-60" />
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Main form
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl min-w-0 flex-nowrap items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <Link2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <YookPayLogo size="sm" className="shrink-0 whitespace-nowrap gap-1.5" />
          <div className="ml-auto flex min-w-0 items-center gap-1">
            {linkData.merchantName && (
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="h-9 min-w-0 max-w-[64px] truncate whitespace-nowrap rounded-md px-1 text-xs font-semibold text-foreground underline decoration-dotted underline-offset-4 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:max-w-[140px] sm:px-2 sm:text-sm"
                    aria-label={`Afficher le nom complet de ${linkData.merchantName}`}
                    title={linkData.merchantName}
                  >
                    <span className="block truncate">{linkData.merchantName}</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent align="end" className="max-w-[calc(100vw-2rem)] break-words">
                  <p className="text-xs text-muted-foreground">Nom complet du commerçant</p>
                  <p className="mt-1 break-words font-semibold text-foreground">{linkData.merchantName}</p>
                </PopoverContent>
              </Popover>
            )}
            <ThemeControls className="shrink-0 gap-1" />
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">

        {/* Product card */}
        <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-primary/10 p-5">
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-10 h-40 w-40 rounded-full bg-primary/10 blur-sm" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-14 h-32 w-32 rounded-full bg-white/35" />
          <div className={`relative flex gap-4 ${linkData.photoData ? "" : "flex-col"}`}>
            {linkData.photoData && (
              <img src={linkData.photoData} alt={linkData.title}
                className="w-20 h-20 rounded-xl object-cover border border-white/70 shadow-sm flex-shrink-0" />
            )}
            <div className="min-w-0">
              <h1 className="font-bold text-lg leading-tight text-foreground">{linkData.title}</h1>
            </div>
          </div>
        </div>

        {linkData.description && (
          <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-primary/10 p-5">
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -right-10 h-40 w-40 rounded-full bg-primary/10 blur-sm" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-14 h-32 w-32 rounded-full bg-white/35" />
            <p className="relative text-sm text-muted-foreground leading-relaxed">{linkData.description}</p>
          </div>
        )}

        {/* Payment form container */}
        <div className="rounded-2xl border border-border bg-card p-5 space-y-5">
          <h2 className="font-semibold">Effectuer le paiement</h2>

          <PaymentModeSelector
            value={payMode}
            onChange={(mode) => {
              setPayMode(mode);
              if (mode !== "crypto") {
                setCryptoResult(null);
                setCryptoPoll("waiting");
              }
              const validCountries = mode === "card"
                ? cardCountries
                : mode === "crypto"
                  ? linkCountries
                  : availableCountries;
              if (!validCountries.some((candidate) => candidate.code === country)) {
                setCountry(validCountries[0]?.code ?? "");
              }
            }}
          />
          {payMode !== "crypto" && activeOps === null && (
            <p className="text-xs text-muted-foreground" role="status" data-testid="status-payment-link-operators-loading">
              Les pays sont disponibles. Vérification des opérateurs en cours...
            </p>
          )}
          {payMode !== "crypto" && activeOpsError && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm" role="alert">
              <span>Impossible de charger les opérateurs.</span>
              <Button type="button" variant="outline" size="sm" onClick={() => setActiveOpsAttempt((attempt) => attempt + 1)}>
                Réessayer
              </Button>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════ CARTE ══ */}
          {payMode === "card" && (
            <form onSubmit={handleCardSubmit} className="space-y-5">
              <div className="space-y-1.5">
                <Label>Pays</Label>
                <CountryPicker
                  options={cardCountryOptions}
                  value={country}
                  onChange={setCountry}
                  data-testid="payment-link-card-country-picker"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Nom</Label>
                <Input type="text" placeholder="Votre nom" value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)} maxLength={50} required />
              </div>

              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" placeholder="vous@exemple.com" value={email}
                  onChange={(e) => setEmail(e.target.value)} required />
              </div>

              {country && (
                <div className="space-y-1.5">
                  <Label>
                    {`Montant à payer${cardSelectedCountry ? ` (${cardSelectedCountry.currency})` : ""}`}
                    {linkData.priceType === "FIXED" && (
                      <span className="text-xs text-muted-foreground ml-2">(montant fixé par le marchand)</span>
                    )}
                  </Label>
                  <Input type="number" min={100} step={1} placeholder="Minimum 100"
                    value={linkData.priceType === "FIXED" && linkData.priceAmount ? String(linkData.priceAmount) : cardAmount}
                    onChange={(e) => setCardAmount(e.target.value)}
                    readOnly={linkData.priceType === "FIXED"}
                    className={linkData.priceType === "FIXED" ? "bg-muted cursor-not-allowed" : ""}
                  />
                </div>
              )}

              <Button type="submit"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
                disabled={cardLoading || !country || activeOps === null || activeOpsError || !cardCountries.some((item) => item.code === country)}>
                {cardLoading ? (
                  <><Loader2 className="w-4 h-4 animate-spin mr-2" />Redirection...</>
                ) : "Payer par carte"}
              </Button>
            </form>
          )}

          {/* ═══════════════════════════════════════════════ MOBILE MONEY ══ */}
          {payMode === "mobile" && (
            <form onSubmit={handleMobileSubmit} className="space-y-5">

              {/* Country */}
              <div className="space-y-1.5">
                <Label>Pays</Label>
                    <CountryPicker
                      options={mobileCountryOptions}
                      value={country}
                      onChange={setCountry}
                      data-testid="payment-link-mobile-country-picker"
                    />
              </div>

              <div className="space-y-1.5">
                <Label>Nom</Label>
                <Input type="text" placeholder="Votre nom" value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)} maxLength={50} required />
              </div>

              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" placeholder="vous@exemple.com" value={email}
                  onChange={(e) => setEmail(e.target.value)} required />
              </div>

              {/* Operator */}
              {country && (
                <div className="space-y-1.5">
                  <Label>Opérateur Mobile Money</Label>
                  <OperatorPicker
                    operators={availableOperators}
                    operatorLabels={activeOps?.[country]?.operatorNames}
                    value={operator}
                    onChange={setOperator}
                    disabled={activeOps === null || activeOpsError}
                    placeholder={activeOpsError ? "Opérateurs indisponibles" : activeOps === null ? "Chargement des opérateurs..." : "Choisissez un opérateur"}
                    aria-label="Opérateur Mobile Money"
                  />
                </div>
              )}

              {/* Operator alerts */}
              {flow === "WAVE" && (
                <Alert className="border-border bg-muted/40">
                  <Info className="h-4 w-4 text-primary-ink" />
                  <AlertTitle className="text-foreground">Paiement Wave</AlertTitle>
                  <AlertDescription className="text-muted-foreground text-sm mt-1">
                    Après validation, vous serez redirigé vers un lien de paiement Wave. Assurez-vous que l'application Wave est installée.
                  </AlertDescription>
                </Alert>
              )}
              {/* Phone */}
              {operator && (
                <div className="space-y-1.5">
                  <Label>Numéro Mobile Money</Label>
                  <div className="flex">
                    {selectedCountry && (
                      <div className="flex items-center px-3 border border-r-0 border-input rounded-l-md bg-muted text-sm text-muted-foreground font-medium select-none">
                        {selectedCountry.dialCode}
                      </div>
                    )}
                    <Input type="tel" placeholder="600 000 000"
                      className={selectedCountry ? "rounded-l-none" : ""}
                      value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                </div>
              )}

              {/* Amount */}
              {operator && (
                <div className="space-y-1.5">
                  <Label>
                    {`Montant à payer${selectedCountry ? ` (${selectedCountry.currency})` : ""}`}
                    {linkData.priceType === "FIXED" && (
                      <span className="text-xs text-muted-foreground ml-2">(montant fixé par le marchand)</span>
                    )}
                  </Label>
                  <Input type="number" min={50} step={1} placeholder="Minimum 50"
                    value={amount} onChange={(e) => setAmount(e.target.value)}
                    readOnly={linkData.priceType === "FIXED"}
                    className={linkData.priceType === "FIXED" ? "bg-muted cursor-not-allowed" : ""}
                  />
                  {selectedCountry && <p className="text-xs text-muted-foreground">Minimum : 50 {selectedCountry.currency}</p>}
                </div>
              )}

              {requiresOtp && (
                <div className="space-y-1.5">
                  <Label>
                    {usesApiOtp
                      ? "Code de vérification"
                      : "Code de paiement"}
                  </Label>
                  {usesApiOtp && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={afribaOtpSending || !phone || !amount}
                      onClick={() => void sendAfribapayOtp()}
                    >
                      {afribaOtpSending ? "Envoi en cours..." : afribaOtpSent ? "Renvoyer le code" : "Envoyer le code"}
                    </Button>
                  )}
                  <Input type="text" inputMode="numeric" maxLength={8} placeholder="Code reçu"
                    value={omOtp} onChange={(e) => setOmOtp(e.target.value)} />
                  <p className="text-xs text-muted-foreground">
                    {usesApiOtp
                      ? "Demandez un code de vérification, puis saisissez-le ici."
                      : routeOtp?.ussdCode
                      ? <>Obtenez le code en composant <strong>{routeOtp.ussdCode}</strong>, puis saisissez-le ici.</>
                      : "Suivez la procédure de vérification indiquée par votre opérateur."}
                  </p>
                </div>
              )}


              <Button type="submit"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
                disabled={submitting || !country || !operator || !phone || !amount || (requiresOtp && !omOtp)}>
                {submitting ? (
                  <><Loader2 className="w-4 h-4 animate-spin mr-2" />Traitement...</>
                ) : (
                  `Payer ${amount && selectedCountry ? formatCurrency(parseFloat(amount), selectedCountry.currency) : ""}`
                )}
              </Button>
            </form>
          )}

          {/* ═══════════════════════════════════════════════════════ CRYPTO ══ */}
          {payMode === "crypto" && (
            <div className="space-y-4">
              {!cryptoResult ? (
                <>
                  <div className="space-y-1.5">
                    <Label>Pays</Label>
                    <CountryPicker
                      options={linkCountries}
                      value={country}
                      onChange={setCountry}
                      data-testid="payment-link-crypto-country-picker"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Nom</Label>
                    <Input type="text" placeholder="Votre nom" value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)} maxLength={50} required />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Email</Label>
                    <Input type="email" placeholder="vous@exemple.com" value={email}
                      onChange={(e) => setEmail(e.target.value)} required />
                  </div>

                  <div>
                    <Label className="block mb-1">Montant USDT à envoyer</Label>
                    <p className="text-xs text-muted-foreground mb-1.5">
                      Minimum : <span className="font-semibold text-amber-600">{cryptoMinUsdt} USDT</span>
                    </p>
                    <Input type="number" min={cryptoMinUsdt} step="0.5"
                      value={cryptoAmount} onChange={(e) => setCryptoAmount(e.target.value)}
                      placeholder={String(cryptoMinUsdt)} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="payment-link-crypto-network">Réseau USDT</Label>
                    <NetworkPicker
                      id="payment-link-crypto-network"
                      data-testid="select-payment-link-crypto-network"
                      aria-label="Réseau USDT du lien"
                      networks={cryptoNetworks}
                      value={cryptoNetworkCode}
                      onChange={setCryptoNetworkCode}
                      placeholder={cryptoNetworksLoading ? "Chargement des réseaux..." : "Choisir un réseau"}
                      disabled={cryptoNetworksLoading || cryptoNetworksError || cryptoNetworks.length === 0}
                    />
                  </div>
                  {cryptoNetworksError && (
                    <Alert variant="destructive">
                      <Info className="h-4 w-4" />
                      <AlertTitle className="text-sm">Réseaux indisponibles</AlertTitle>
                      <AlertDescription className="text-xs">
                        Impossible de charger les réseaux USDT. Réessayez avant de continuer.
                      </AlertDescription>
                    </Alert>
                  )}
                  <Alert className="border-border bg-muted/40">
                    <Info className="h-4 w-4 text-primary-ink" />
                    <AlertTitle className="text-foreground text-sm">
                      {cryptoNetworks.find((network) => network.assetCode === cryptoNetworkCode)?.label ?? "Réseau de paiement"}
                    </AlertTitle>
                    <AlertDescription className="text-muted-foreground text-xs mt-1">
                      Envoyez uniquement des USDT sur le réseau sélectionné. Un envoi depuis un autre réseau peut entraîner la perte des fonds.
                    </AlertDescription>
                  </Alert>

                  <Button className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
                    onClick={handleCryptoSubmit}
                    disabled={cryptoLoading || !customerName.trim() || !email.trim() || cryptoNetworksLoading || cryptoNetworksError || !cryptoNetworkCode}>
                    {cryptoLoading ? (
                      <><Loader2 className="w-4 h-4 animate-spin mr-2" />Génération en cours...</>
                    ) : "Générer une adresse de dépôt"}
                  </Button>
                </>

              ) : cryptoPoll === "failed" ? (
                <div className="flex flex-col items-center gap-4 py-6">
                  <div className="h-16 w-16 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
                    <XCircle className="h-9 w-9 text-red-600" />
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-red-700 dark:text-red-400">Paiement expiré</p>
                    <p className="text-sm text-muted-foreground mt-1">La transaction n'a pas été confirmée. Contactez le support si des fonds ont été envoyés.</p>
                  </div>
                  <Button variant="outline" onClick={() => { setCryptoResult(null); setCryptoPoll("waiting"); }}>
                    Réessayer
                  </Button>
                </div>

              ) : (
                <div className="space-y-4">
                  {/* Address card */}
                  <div className="rounded-lg bg-primary-soft/35 border border-primary/30 p-4">
                    <p className="text-xs text-primary-ink font-semibold uppercase mb-3">
                      Adresse de paiement USDT {cryptoResult.network}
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
                                title="QR code de l’adresse de paiement USDT"
                                data-testid="img-payment-link-qr"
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
                          <Button size="sm" variant="outline" onClick={() => handleCopyAddress(cryptoResult.payAddress)}>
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

                  {/* Spinner */}
                  <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-4">
                    <svg className="h-5 w-5 text-primary-ink animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-foreground" data-testid="status-payment-link-verification">Vérification du paiement en cours…</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        La confirmation blockchain peut prendre 5 à 20 minutes. Cette page se met à jour automatiquement.
                      </p>
                    </div>
                  </div>

                  <Button variant="outline" className="w-full"
                    onClick={() => { setCryptoResult(null); setCryptoPoll("waiting"); setCryptoAmount(String(cryptoMinUsdt)); }}>
                    Nouveau paiement
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Trust footer */}
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground pb-4">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Paiement sécurisé par</span>
          <a href="/" className="hover:opacity-80 transition-opacity"><YookPayLogo size="sm" /></a>
        </div>
      </div>
    </div>
  );
}
