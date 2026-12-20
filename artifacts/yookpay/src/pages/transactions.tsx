import { useState, useEffect, useRef, useMemo } from "react";
import {
  useGetTransactions,
  useGetWallets,
  getGetTransactionsQueryKey,
  getGetWalletsQueryKey,
  getGetDashboardSummaryQueryKey,
  customFetch,
} from "@workspace/api-client-react";
import type { GetTransactionsParams } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency, formatDate } from "@/lib/format";
import { sanitizeProviderNames } from "@/lib/public-messages";
import { OPERATOR_LABELS } from "@/lib/countries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OperatorLogo } from "@/components/operator-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  ChevronLeft,
  ChevronRight,
  ArrowDownCircle,
  ArrowUpCircle,
  ArrowRightLeft,
  Copy,
  Check,
  RefreshCw,
  Pencil,
  Send,
  Loader2,
  Code2,
  Search,
  X,
} from "lucide-react";
import { COUNTRIES, type CountryPickerOption } from "@/lib/countries";
import { CountryPicker } from "@/components/country-picker";
import { format, isToday, isYesterday, isThisWeek, isThisMonth } from "date-fns";
import { enUS, fr } from "date-fns/locale";
import { useLanguage, type TranslationKey } from "@/components/language-provider";

type Tx = {
  id: number;
  type: string;
  status: string;
  amount: number;
  fee: number;
  netAmount: number;
  currency: string;
  country: string | null;
  operator: string | null;
  phone: string | null;
  reference: string;
  feeRate: number | null;
  isApiPayment?: boolean;
  merchantReference?: string | null;
  metadata: unknown;
  createdAt: string | Date;
  updatedAt: string | Date;
};

function StatusBadge({ status, pulse }: { status: string; pulse?: boolean }) {
  switch (status) {
    case "SUCCESS":
      return <Badge className="bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25 border-emerald-500/20 text-[10px] px-1.5 py-0.5">Réussi</Badge>;
    case "PENDING":
      return (
        <Badge className="bg-orange-500/15 text-orange-600 hover:bg-orange-500/25 border-orange-500/20 text-[10px] px-1.5 py-0.5">
          {pulse && <span className="inline-block w-1.5 h-1.5 rounded-full bg-orange-500 mr-1 animate-pulse" />}
          En attente
        </Badge>
      );
    case "FAILED":
      return <Badge className="bg-rose-500/15 text-rose-600 hover:bg-rose-500/25 border-rose-500/20 text-[10px] px-1.5 py-0.5">Échoué</Badge>;
    default:
      return <Badge variant="outline" className="text-[10px] px-1.5 py-0.5">{status}</Badge>;
  }
}

function transactionRowTone(status: string): string {
  switch (status) {
    case "SUCCESS":
      return "bg-emerald-500/10 hover:bg-emerald-500/20";
    case "PENDING":
      return "bg-orange-500/10 hover:bg-orange-500/20";
    case "FAILED":
      return "bg-rose-500/15 hover:bg-rose-500/25";
    default:
      return "bg-card hover:bg-muted/50";
  }
}

function TypeIcon({ type }: { type: string }) {
  switch (type) {
    case "DEPOSIT":    return <ArrowDownCircle className="h-5 w-5 text-emerald-500 shrink-0" />;
    case "WITHDRAWAL": return <ArrowUpCircle className="h-5 w-5 text-rose-500 shrink-0" />;
    case "TRANSFER":   return <ArrowRightLeft className="h-5 w-5 text-primary-ink shrink-0" />;
    default:           return null;
  }
}

function getExchangeMeta(tx: Tx) {
  const m = tx.metadata as Record<string, string> | null;
  if (!m) return null;
  const from = m.fromCurrency as string | undefined;
  const to = m.toCurrency as string | undefined;
  const type = m.exchangeType as string | undefined;
  if (!from || !to) return null;
  return { from, to, type };
}

function isRectified(tx: Tx): boolean {
  const m = tx.metadata as Record<string, unknown> | null;
  return !!m?.isRectification;
}

function isApiPayment(tx: Tx): boolean {
  if (tx.isApiPayment === true) return true;
  const m = tx.metadata as Record<string, unknown> | null;
  if (!m || typeof m !== "object" || Array.isArray(m)) return false;
  if (m.source === "API" || m.apiPayment === true) return true;
  if (typeof m.apiKeyId === "number" && Number.isFinite(m.apiKeyId)) return true;
  if (typeof m.notificationUrl === "string" && m.notificationUrl.trim().length > 0) return true;
  if (m.flow === "direct" || m.flow === "redirect") return true;
  return false;
}

const SITE_REF_KEYS = [
  "externalReference", "external_reference", "merchantReference", "merchant_reference",
  "siteReference", "site_reference", "clientReference", "client_reference",
  "orderId", "order_id", "orderRef", "order_ref", "orderNumber", "order_number",
  "invoiceId", "invoice_id", "reference", "ref",
  "transactionReference", "transaction_reference",
  "merchantTransactionId", "merchant_transaction_id", "customRef", "custom_ref",
] as const;

function getMerchantReference(tx: Tx): string | null {
  if (typeof tx.merchantReference === "string" && tx.merchantReference.trim()) {
    return tx.merchantReference.trim();
  }
  const m = tx.metadata as Record<string, unknown> | null;
  if (!m || typeof m !== "object" || Array.isArray(m)) return null;
  for (const key of SITE_REF_KEYS) {
    const raw = m[key];
    if (typeof raw === "string" && raw.trim()) return raw.trim();
    if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
  }
  return null;
}

function ApiPaymentBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
      <Code2 className="h-2.5 w-2.5 shrink-0" />
      {compact ? "API" : "Paiement API"}
    </span>
  );
}

function RectificationBadge() {
  return (
    <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
      <Pencil className="h-2 w-2" />
      Rectification
    </span>
  );
}

function richTypeLabel(tx: Tx, t: (key: TranslationKey) => string): string {
  const meta = getExchangeMeta(tx);
  if (meta) return `${t("transactions.type.exchange")} ${meta.from} → ${meta.to}`;
  if (tx.currency === "USDT" && tx.type === "DEPOSIT") {
    return t("transactions.type.cryptoDeposit");
  }
  if (tx.operator === "CRYPTO" || (tx.currency === "USDT" && tx.type === "WITHDRAWAL")) {
    return t("transactions.type.cryptoWithdrawal");
  }
  if (tx.type === "DEPOSIT")    return t("transactions.type.mobileDeposit");
  if (tx.type === "WITHDRAWAL") return t("transactions.type.mobileWithdrawal");
  if (tx.type === "TRANSFER")   return t("transactions.type.transfer");
  return tx.type;
}

function fmtSmart(n: number, currency: string) {
  const dec = currency === "USDT" ? 4 : 0;
  return n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + " " + currency;
}

function fmtTime(d: string | Date) {
  return format(new Date(d), "HH:mm");
}

function dateGroupLabel(d: string | Date, language: "fr" | "en"): string {
  const date = new Date(d);
  const locale = language === "en" ? enUS : fr;
  if (isToday(date)) return language === "en" ? "Today" : "Aujourd'hui";
  if (isYesterday(date)) return language === "en" ? "Yesterday" : "Hier";
  if (isThisWeek(date, { locale })) return format(date, "EEEE", { locale });
  if (isThisMonth(date)) return format(date, "d MMMM", { locale });
  return format(date, "d MMMM yyyy", { locale });
}

function groupByDate(txs: Tx[], language: "fr" | "en"): { label: string; transactions: Tx[] }[] {
  const groups: Map<string, Tx[]> = new Map();
  for (const tx of txs) {
    const label = dateGroupLabel(tx.createdAt, language);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(tx);
  }
  return Array.from(groups.entries()).map(([label, transactions]) => ({ label, transactions }));
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="ml-2 text-muted-foreground hover:text-foreground transition-colors"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-start gap-4 py-2.5">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className="text-sm font-medium text-right">{value}</span>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-1 mt-4 first:mt-0">
      {children}
    </p>
  );
}

function SendNotifButton({ txId }: { txId: number }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [sent, setSent]       = useState(false);

  const handleSend = async () => {
    setLoading(true);
    try {
      const result = await customFetch(`/api/transactions/${txId}/notify`, { method: "POST" }) as { message?: string };
      setSent(true);
      toast({
        title: "Notification envoyée",
        description: sanitizeProviderNames(
          result?.message,
          "Votre serveur a bien été notifié.",
        ),
      });
      setTimeout(() => setSent(false), 4000);
    } catch (err: unknown) {
      const raw = (err as { message?: string })?.message ?? "Erreur inconnue";
      const msg = sanitizeProviderNames(
        raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, ""),
        "La notification n’a pas pu être envoyée.",
      );
      if (msg.includes("NoWebhookUrl")) {
        toast({ variant: "destructive", title: "URL webhook manquante", description: "Configurez une URL webhook dans vos paramètres de compte." });
      } else {
        toast({ variant: "destructive", title: "Échec de la notification", description: msg });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      className="w-full gap-2 mt-1"
      onClick={handleSend}
      disabled={loading}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : sent ? (
        <Check className="h-3.5 w-3.5 text-emerald-500" />
      ) : (
        <Send className="h-3.5 w-3.5" />
      )}
      {sent ? "Notification envoyée !" : "Envoyer notification"}
    </Button>
  );
}

function TransactionDetail({ tx, open, onClose }: { tx: Tx | null; open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  if (!tx) return null;

  const country = tx.country ? COUNTRIES.find((c) => c.code === tx.country) : null;
  const isWithdraw = tx.type === "WITHDRAWAL";
  const exMeta = getExchangeMeta(tx);
  const meta = tx.metadata as Record<string, string> | null;
  const isDirectExchange = exMeta?.type === "DIRECT_COUNTRY_CONVERSION";
  const isOutflow = isWithdraw || isDirectExchange;
  const destinationCountry = isDirectExchange && meta?.toCountry
    ? COUNTRIES.find((item) => item.code === meta.toCountry)
    : null;

  const feeCurrency  = exMeta
    ? (exMeta.type === "FIAT_TO_USDT" || isDirectExchange ? exMeta.from : "USDT")
    : tx.currency;
  const netCurrency  = exMeta ? exMeta.to : tx.currency;
  const netLabel     = exMeta
    ? (isDirectExchange ? "Montant crédité" : exMeta.type === "FIAT_TO_USDT" ? "USDT reçus" : "Fiat estimé")
    : (isWithdraw ? "Total débité" : "Montant reçu");

  const isCrypto    = tx.operator === "CRYPTO" || tx.currency === "USDT";
  const cryptoAddr  = meta?.address as string | undefined;
  const cryptoTxId  = meta?.paymentId ?? meta?.txId as string | undefined;
  const exchRate    = meta?.exchangeRate as string | undefined;
  const apiPayment  = isApiPayment(tx);
  const merchantRef = getMerchantReference(tx);

  const label = richTypeLabel(tx, t);

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-[420px] overflow-y-auto p-0">
          <div className={`px-5 pt-6 pb-5 ${isOutflow ? "bg-rose-50 dark:bg-rose-900/20" : "bg-emerald-50 dark:bg-emerald-900/20"}`}>
          <SheetHeader className="mb-0">
            <SheetTitle className="flex items-center gap-2 text-base">
              <TypeIcon type={tx.type} />
              <span>{label}</span>
            </SheetTitle>
          </SheetHeader>
          <div className="text-center mt-4">
            <div className="mb-2 flex items-center justify-center gap-1.5 flex-wrap">
              <StatusBadge status={tx.status} pulse={tx.status === "PENDING"} />
              {apiPayment && <ApiPaymentBadge />}
            </div>
            <div className={`text-4xl font-extrabold tabular-nums ${isOutflow ? "text-rose-600" : "text-emerald-600"}`}>
              {isOutflow ? "−" : "+"}{fmtSmart(tx.amount, tx.currency)}
            </div>
            <div className="text-xs text-muted-foreground mt-1">{formatDate(tx.createdAt)}</div>
          </div>
        </div>

        <div className="px-5 pb-8">
          {isRectified(tx) && (
            <div className="mt-4 mb-2 flex items-start gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2.5">
              <Pencil className="h-3.5 w-3.5 text-primary-ink mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-foreground">Transaction rectifiée</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Cette transaction a été modifiée manuellement par l'administration.
                  {(tx.metadata as Record<string, unknown>)?.adminNote
                    ? ` Note : ${(tx.metadata as Record<string, unknown>).adminNote}`
                    : ""}
                </p>
              </div>
            </div>
          )}
          <SectionTitle>Références</SectionTitle>
          <div className="space-y-1">
            <div className="flex justify-between items-center py-2.5 border-b border-border/50">
              <span className="text-sm text-muted-foreground">Réf. YookPay</span>
              <span className="flex items-center gap-1">
                <span className="font-mono text-xs font-semibold">{tx.reference}</span>
                <CopyButton text={tx.reference} />
              </span>
            </div>
            {merchantRef && (
              <div className="flex justify-between items-center py-2.5 border-b border-border/50">
                <span className="text-sm text-muted-foreground">Réf. site marchand</span>
                <span className="flex items-center gap-1 min-w-0">
                  <span className="font-mono text-xs font-semibold break-all text-right">{merchantRef}</span>
                  <CopyButton text={merchantRef} />
                </span>
              </div>
            )}
            {cryptoTxId && (
              <div className="flex justify-between items-center py-2.5 border-b border-border/50">
                <span className="text-sm text-muted-foreground">ID paiement crypto</span>
                <span className="flex items-center gap-1">
                  <span className="font-mono text-xs max-w-[160px] truncate">{cryptoTxId}</span>
                  <CopyButton text={String(cryptoTxId)} />
                </span>
              </div>
            )}
            {cryptoAddr && (
              <div className="flex justify-between items-start py-2.5 border-b border-border/50">
                <span className="text-sm text-muted-foreground shrink-0 mr-4">Adresse crypto</span>
                <span className="flex items-center gap-1">
                  <span className="font-mono text-xs max-w-[160px] truncate">{cryptoAddr}</span>
                  <CopyButton text={cryptoAddr} />
                </span>
              </div>
            )}
          </div>

          <SectionTitle>Détails financiers</SectionTitle>
          <div className="divide-y divide-border/50">
            {exMeta && (
              <DetailRow label="Direction d'échange" value={
                <span className="font-semibold text-primary-ink">{exMeta.from} → {exMeta.to}</span>
              } />
            )}
            <DetailRow label="Montant brut" value={
              <span className="font-mono font-semibold">{fmtSmart(tx.amount, tx.currency)}</span>
            } />
            <DetailRow
              label={`Frais${tx.feeRate ? ` (${(tx.feeRate * 100).toFixed(2)}%)` : ""}`}
              value={<span className="text-amber-600 font-mono">{fmtSmart(tx.fee, feeCurrency)}</span>}
            />
            <DetailRow
              label={netLabel}
              value={
                <span className={`font-semibold font-mono ${isWithdraw ? "text-rose-600" : "text-emerald-600"}`}>
                  {fmtSmart(tx.netAmount, netCurrency)}
                </span>
              }
            />
            {exchRate && (
              <DetailRow label="Taux de change" value={
                <span className="font-mono text-xs">
                  {parseFloat(exchRate).toLocaleString("en-US", { maximumFractionDigits: 4 })} {netCurrency}/{feeCurrency}
                </span>
              } />
            )}
          </div>

          <SectionTitle>Informations</SectionTitle>
          <div className="divide-y divide-border/50">
            <DetailRow label="Type" value={<span className="font-semibold">{label}</span>} />
            {apiPayment && (
              <DetailRow label="Source" value={<ApiPaymentBadge />} />
            )}
            {!exMeta && <DetailRow label="Devise" value={tx.currency} />}
            {tx.phone && (
              <DetailRow label="Numéro de téléphone" value={
                <span className="flex items-center font-mono font-semibold">
                  {tx.phone}
                  <CopyButton text={tx.phone} />
                </span>
              } />
            )}
            {tx.operator && tx.operator !== "EXCHANGE" && !isCrypto && (
              <DetailRow
                label="Opérateur"
                value={
                  <span className="inline-flex items-center gap-2">
                    <OperatorLogo operator={tx.operator} size="sm" decorative />
                    <span className="font-semibold">{OPERATOR_LABELS[tx.operator] ?? tx.operator}</span>
                  </span>
                }
              />
            )}
            {isCrypto && (
              <DetailRow label="Réseau" value="USDT (réseau crypto)" />
            )}
            {country && (
              <DetailRow label="Pays" value={
                <span className="flex items-center gap-1.5">
                  <span>{country.flag}</span>
                  <span>{country.name}</span>
                </span>
              } />
            )}
            {destinationCountry && (
              <DetailRow label="Pays de destination" value={
                <span className="flex items-center gap-1.5">
                  <span>{destinationCountry.flag}</span>
                  <span>{destinationCountry.name}</span>
                </span>
              } />
            )}
            <DetailRow label="Date de création" value={
              <span className="text-xs">{formatDate(tx.createdAt)}</span>
            } />
            <DetailRow label="Dernière mise à jour" value={
              <span className="text-xs">{formatDate(tx.updatedAt)}</span>
            } />
          </div>

          {apiPayment && (
            <div className="pt-4 border-t border-border/50 mt-4">
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/60 mb-2">Actions</p>
              <SendNotifButton txId={tx.id} />
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default function Transactions() {
  const { language, t } = useLanguage();
  const qc = useQueryClient();
  const [page, setPage]         = useState(1);
  const [status, setStatus]     = useState<string>("ALL");
  const [walletFilter, setWalletFilter] = useState<string>("ALL");
  const [searchInput, setSearchInput]   = useState("");
  const [search, setSearch]             = useState("");
  const [selectedTx, setSelectedTx] = useState<Tx | null>(null);
  const [sheetOpen, setSheetOpen]   = useState(false);
  const { data: wallets } = useGetWallets();

  const walletOptions = useMemo<CountryPickerOption[]>(() => {
    const options = (wallets ?? []).map((wallet) => {
      const country = COUNTRIES.find((item) => item.code === wallet.country);
      const isGlobalWallet = wallet.country === "ZZ" && wallet.currency === "USDT";
      return {
        code: `${wallet.country}.${wallet.currency}`,
        name: country?.name ?? (isGlobalWallet ? "Portefeuille global" : wallet.country),
        flag: country?.flag ?? "🌐",
        currency: wallet.currency,
        dialCode: country?.dialCode,
        extraLabel: wallet.country,
      };
    });
    return options.sort((a, b) => {
      if (a.code.startsWith("ZZ.")) return 1;
      if (b.code.startsWith("ZZ.")) return -1;
      return a.name.localeCompare(b.name, "fr");
    });
  }, [wallets]);

  const params: GetTransactionsParams = { page, limit: 20 };
  if (status !== "ALL")   params.status   = status as GetTransactionsParams["status"];
  if (walletFilter !== "ALL") {
    const [country, currency] = walletFilter.split(".");
    params.country = country;
    params.currency = currency;
  }
  if (search) params.search = search;

  const applySearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };
  const clearSearch = () => {
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const prevStatusMapRef = useRef<Record<number, string>>({});

  const { data, isLoading, isFetching, refetch } = useGetTransactions(params, {
    query: {
      queryKey: getGetTransactionsQueryKey(params),
      refetchInterval: (query) => {
        const txs = (query.state.data as { transactions?: { status: string }[] } | undefined)?.transactions;
        return txs?.some((tx) => tx.status === "PENDING") ? 3000 : false;
      },
    },
  });

  useEffect(() => {
    if (!data?.transactions) return;
    const current: Record<number, string> = {};
    let changed = false;
    for (const tx of data.transactions) {
      current[tx.id] = tx.status;
      const prev = prevStatusMapRef.current[tx.id];
      if (prev === "PENDING" && tx.status !== "PENDING") changed = true;
    }
    if (changed) {
      qc.invalidateQueries({ queryKey: getGetWalletsQueryKey() });
      qc.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    }
    prevStatusMapRef.current = current;
  }, [data, qc]);

  useEffect(() => {
    if (!selectedTx || !data?.transactions) return;
    const updated = data.transactions.find((tx) => tx.id === selectedTx.id);
    if (updated && updated.status !== selectedTx.status) {
      setSelectedTx(updated as unknown as Tx);
    }
  }, [data, selectedTx]);

  const hasPending = data?.transactions.some((tx) => tx.status === "PENDING") ?? false;
  const groups = groupByDate((data?.transactions ?? []) as unknown as Tx[], language);

  const openDetail = (tx: Tx) => {
    setSelectedTx(tx);
    setSheetOpen(true);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-3">
            <CardTitle>Historique des transactions</CardTitle>
            {hasPending && (
              <span className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-500/10 border border-amber-500/20 rounded-full px-2.5 py-1">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                Mise à jour auto
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1 w-full sm:w-auto">
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applySearch()}
                placeholder="Réf. YookPay ou réf. marchand…"
                className="h-9 sm:w-[220px] text-sm"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={applySearch}
                className="h-9 w-9 shrink-0 p-0"
                aria-label="Rechercher"
              >
                <Search className="h-3.5 w-3.5" />
              </Button>
              {search && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSearch}
                  className="h-9 w-9 shrink-0 p-0"
                  aria-label="Effacer la recherche"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>

            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
              <SelectTrigger className="w-[140px] h-9">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tous les statuts</SelectItem>
                <SelectItem value="SUCCESS">Réussi</SelectItem>
                <SelectItem value="PENDING">En attente</SelectItem>
                <SelectItem value="FAILED">Échoué</SelectItem>
              </SelectContent>
            </Select>

            <div className="w-[170px] max-w-full">
              <CountryPicker
                options={walletOptions}
                value={walletFilter}
                onChange={(value) => { setWalletFilter(value); setPage(1); }}
                placeholder="Portefeuille"
                searchPlaceholder="Rechercher un portefeuille"
                aria-label="Filtrer par portefeuille"
                specialOption={{ value: "ALL", label: "Tous les portefeuilles" }}
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="gap-1.5 h-9"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
              Actualiser
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 py-3 px-1">
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <div className="text-right space-y-1.5">
                    <Skeleton className="h-4 w-24 ml-auto" />
                    <Skeleton className="h-3 w-14 ml-auto" />
                  </div>
                </div>
              ))}
            </div>
          ) : groups.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              Aucune transaction trouvée.
            </div>
          ) : (
            <div className="space-y-1">
              {groups.map((group) => (
                <div key={group.label}>
                  {/* Section header */}
                  <div className="px-1 pt-4 pb-1 first:pt-0">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground/60">
                      {group.label}
                    </span>
                  </div>

                  {/* Transactions in this group */}
                  <div className="rounded-xl border border-border overflow-hidden divide-y divide-border/60">
                    {group.transactions.map((tx) => {
                      const exMeta = getExchangeMeta(tx);
                      const isWithdraw = tx.type === "WITHDRAWAL";
                      const isDirectExchange = exMeta?.type === "DIRECT_COUNTRY_CONVERSION";
                      const netCur = exMeta ? exMeta.to : tx.currency;
                      const sub = tx.operator && tx.operator !== "EXCHANGE" && tx.operator !== "CRYPTO"
                        ? tx.operator
                        : tx.phone ?? null;

                      return (
                        <button
                          key={tx.id}
                          className={`w-full flex items-center gap-3 px-4 py-3.5 transition-colors text-left ${transactionRowTone(tx.status)}`}
                          onClick={() => openDetail(tx)}
                        >
                          {/* Icon */}
                          <div className={`flex items-center justify-center w-9 h-9 rounded-full shrink-0 ${
                            isWithdraw ? "bg-rose-500/10" : tx.type === "TRANSFER" ? "bg-primary/15" : "bg-emerald-500/10"
                          }`}>
                            <TypeIcon type={tx.type} />
                          </div>

                          {/* Label + sub */}
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">{richTypeLabel(tx, t)}</div>
                            {(sub || isApiPayment(tx)) && (
                              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                                {sub && (
                                  <span className="text-xs text-muted-foreground font-mono truncate">{sub}</span>
                                )}
                                {isApiPayment(tx) && <ApiPaymentBadge compact />}
                              </div>
                            )}
                            {isRectified(tx) && (
                              <div className="mt-0.5"><RectificationBadge /></div>
                            )}
                          </div>

                          {/* Amount + status + time */}
                          <div className="text-right shrink-0">
                            {isDirectExchange ? (
                              <>
                                <div className="text-sm font-semibold tabular-nums text-rose-600">
                                  −{fmtSmart(tx.amount, tx.currency)}
                                </div>
                                <div className="text-xs font-medium tabular-nums text-emerald-600">
                                  +{fmtSmart(tx.netAmount, netCur)}
                                </div>
                              </>
                            ) : (
                              <div className={`text-sm font-semibold tabular-nums ${isWithdraw ? "text-rose-600" : "text-emerald-600"}`}>
                                {isWithdraw ? "−" : "+"}{fmtSmart(tx.amount, tx.currency)}
                              </div>
                            )}
                            <div className="flex items-center justify-end gap-1.5 mt-0.5">
                              <StatusBadge status={tx.status} pulse={tx.status === "PENDING"} />
                              <span className="text-[10px] text-muted-foreground/60">{fmtTime(tx.createdAt)}</span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between mt-5 pt-4 border-t border-border">
              <div className="text-sm text-muted-foreground">
                Page {data.page} sur {data.totalPages}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-8 whitespace-nowrap px-2 text-xs"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Précédent
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-8 whitespace-nowrap px-2 text-xs"
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  disabled={page === data.totalPages}
                >
                  Suivant
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <TransactionDetail
        tx={selectedTx}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
}
