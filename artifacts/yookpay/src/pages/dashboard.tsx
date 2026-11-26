import { useState, useMemo } from "react";
import { SupportFloat } from "@/components/support-float";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import {
  useGetVolumeChart,
  getGetVolumeChartQueryKey,
  customFetch,
} from "@workspace/api-client-react";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import {
  ArrowDownRight,
  ArrowUpRight,
  TrendingUp,
  ArrowRightLeft,
  CalendarIcon,
  X,
} from "lucide-react";
import { IconTile, DepositIcon, WithdrawIcon, ChartIcon, PercentIcon, WalletIcon } from "@/components/product-icons";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear } from "date-fns";
import { fr } from "date-fns/locale";
import type { DateRange } from "react-day-picker";

type Period = "day" | "week" | "month" | "year" | "custom";
type TxType = "ALL" | "DEPOSIT" | "WITHDRAWAL" | "TRANSFER";
interface DashboardWallet {
  id: number;
  currency: string;
  balance: number;
  lockedBalance?: number;
  country: string | null;
}

function getPeriodRange(period: Period, customRange: DateRange | undefined): { from: Date; to: Date } | null {
  const now = new Date();
  switch (period) {
    case "day":   return { from: startOfDay(now),   to: endOfDay(now) };
    case "week":  return { from: startOfWeek(now, { weekStartsOn: 1 }), to: endOfWeek(now, { weekStartsOn: 1 }) };
    case "month": return { from: startOfMonth(now), to: endOfMonth(now) };
    case "year":  return { from: startOfYear(now),  to: endOfYear(now) };
    case "custom":
      if (customRange?.from && customRange?.to)   return { from: startOfDay(customRange.from), to: endOfDay(customRange.to) };
      if (customRange?.from)                       return { from: startOfDay(customRange.from), to: endOfDay(customRange.from) };
      return null;
    default: return null;
  }
}

export default function Dashboard() {
  const { user } = useAuth();

  const [period, setPeriod] = useState<Period>("month");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [customRange, setCustomRange] = useState<DateRange | undefined>(undefined);
  const [txType, setTxType] = useState<TxType>("ALL");

  const periodRange = useMemo(() => getPeriodRange(period, customRange), [period, customRange]);

  const summaryParams = useMemo(() => {
    const params = new URLSearchParams();
    if (periodRange?.from) params.set("from", periodRange.from.toISOString());
    if (periodRange?.to)   params.set("to",   periodRange.to.toISOString());
    return params.toString();
  }, [periodRange]);

  const { data: summary, isLoading: isLoadingSummary } = useQuery({
    queryKey: ["dashboard-summary", summaryParams],
    queryFn: () => customFetch<any>(`/api/dashboard/summary${summaryParams ? `?${summaryParams}` : ""}`),
  });

  const { data: wallets = [] } = useQuery<DashboardWallet[]>({
    queryKey: ["dashboard-wallets"],
    queryFn: () => customFetch<DashboardWallet[]>("/api/wallets"),
    refetchInterval: 15_000,
  });

  const { data: volumeData, isLoading: isLoadingVolume } = useGetVolumeChart({
    query: { queryKey: getGetVolumeChartQueryKey() },
  });

  const primaryCountry = (user as { country?: string | null } | null)?.country ?? null;

  // Keep the selected country visible; show other wallets only while funded.
  const sortedWallets = useMemo(() => {
    return wallets
      .filter((wallet) => (
        wallet.country === primaryCountry ||
        Number(wallet.balance) > 0 ||
        Number(wallet.lockedBalance ?? 0) > 0
      ))
      .sort((a, b) => Number(b.balance) - Number(a.balance));
  }, [wallets, primaryCountry]);

  const filteredTransactions = useMemo(() => {
    if (!summary) return [];
    return summary.recentTransactions.filter((tx: any) => {
      return txType === "ALL" || tx.type === txType;
    });
  }, [summary, txType]);

  function rangeLabel(): string {
    if (period !== "custom") {
      const labels: Record<Period, string> = {
        day: "Aujourd'hui", week: "Cette semaine", month: "Ce mois", year: "Cette année", custom: "",
      };
      return labels[period];
    }
    if (customRange?.from && customRange?.to) {
      return `${format(customRange.from, "d MMM", { locale: fr })} → ${format(customRange.to, "d MMM yyyy", { locale: fr })}`;
    }
    if (customRange?.from) return format(customRange.from, "d MMM yyyy", { locale: fr });
    return "Choisir période";
  }
  const activeLabel = rangeLabel();

  const PERIODS: { key: Period; label: string }[] = [
    { key: "day",   label: "Jour" },
    { key: "week",  label: "Semaine" },
    { key: "month", label: "Mois" },
    { key: "year",  label: "Année" },
  ];

  if (isLoadingSummary || !summary) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <Skeleton className="h-4 w-[100px]" />
                <Skeleton className="h-4 w-4 rounded-full" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-[120px] mb-2" />
                <Skeleton className="h-3 w-[80px]" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 md:grid-cols-7">
          <Card className="col-span-4">
            <CardHeader>
              <Skeleton className="h-6 w-[150px] mb-2" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[300px] w-full" />
            </CardContent>
          </Card>
          <Card className="col-span-3">
            <CardHeader>
              <Skeleton className="h-6 w-[150px] mb-2" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "SUCCESS":
        return <Badge className="bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 border-emerald-500/20">Succès</Badge>;
      case "PENDING":
        return <Badge className="bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 border-amber-500/20">En attente</Badge>;
      case "FAILED":
        return <Badge className="bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 border-rose-500/20">Échoué</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const walletLabels: Record<string, string> = {
    XAF: "Afrique Centrale",
    XOF: "Afrique de l'Ouest",
    CDF: "Afrique Centrale",
    USDT: "Crypto / USDT",
  };

  return (
    <>
    <div className="space-y-6">

      {/* ── Wallet Balance Cards ── */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {sortedWallets.map((wallet) => {
          const label = walletLabels[wallet.currency] ?? (wallet.country ? `${wallet.country} · ${wallet.currency}` : wallet.currency);
          return (
            <Link
              key={wallet.id}
              href={`/wallets/${wallet.id}`}
              aria-label={`Voir les soldes ${wallet.country ? `${wallet.country} ${wallet.currency}` : wallet.currency}`}
              className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
            <div
              className="rounded-2xl border border-primary-border bg-primary p-5 text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              data-testid={`wallet-card-${wallet.country ?? "global"}-${wallet.currency}-${wallet.id}`}
            >
              <IconTile icon={WalletIcon} tone="inverse" className="mb-4" />
              <div className="flex items-center justify-between mb-5">
                <span className="rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background">
                  {wallet.country ? `${wallet.country} · ${wallet.currency}` : wallet.currency}
                </span>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-xs text-primary-foreground/70">Actif</span>
                </div>
              </div>
              <div
                className="text-2xl font-semibold tracking-tight tabular-nums"
                data-testid={`text-balance-${wallet.country ?? "global"}-${wallet.currency}-${wallet.id}`}
              >
                {formatCurrency(wallet.balance, wallet.currency)}
              </div>
              <p className="mt-1 text-xs text-primary-foreground/70">{label}</p>

              {wallet.currency === "USDT" && (wallet as any).lockedBalance > 0 ? (
                <div className="mt-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="opacity-70">Disponible</span>
                    <span className="font-medium">{formatCurrency(wallet.balance - (wallet as any).lockedBalance, "USDT")}</span>
                  </div>
                  <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
                    <span>Verrouillé (échange)</span>
                    <span className="font-medium">{formatCurrency((wallet as any).lockedBalance, "USDT")}</span>
                  </div>
                </div>
              ) : (
                <div className="mt-4 flex items-center gap-1 text-xs text-primary-foreground/70">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Solde disponible</span>
                </div>
              )}
            </div>
            </Link>
          );
        })}
      </div>

      {/* ── Filter Bar ── */}
      <Card className="border-border/60">
        <CardContent className="py-4 px-4">
          <div className="flex flex-wrap items-center gap-2">

            {/* Period quick-select pills */}
            <div className="flex items-center gap-1 rounded-lg bg-muted/50 p-1">
              {PERIODS.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => { setPeriod(key); setCustomRange(undefined); }}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    period === key && key !== "custom"
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Calendar range picker */}
            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <button
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-sm font-medium transition-colors ${
                    period === "custom"
                      ? "border-primary-border bg-primary-soft text-foreground"
                      : "border-border text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  <CalendarIcon className="w-4 h-4" />
                  {period === "custom" && customRange?.from
                    ? customRange.to
                      ? `${format(customRange.from, "d MMM", { locale: fr })} → ${format(customRange.to, "d MMM yyyy", { locale: fr })}`
                      : format(customRange.from, "d MMM yyyy", { locale: fr })
                    : "Période"}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <div className="p-3 border-b border-border">
                  <p className="text-xs text-muted-foreground font-medium">Sélectionnez une plage de dates</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Cliquez sur le début puis la fin de la période</p>
                </div>
                <Calendar
                  mode="range"
                  selected={customRange}
                  onSelect={(range) => {
                    setCustomRange(range ?? undefined);
                    setPeriod("custom");
                    if (range?.from && range?.to) setCalendarOpen(false);
                  }}
                  disabled={(date) => date > new Date()}
                  numberOfMonths={1}
                  initialFocus
                />
              </PopoverContent>
            </Popover>

            {/* Clear custom range */}
            {period === "custom" && customRange && (
              <button
                onClick={() => { setPeriod("month"); setCustomRange(undefined); }}
                className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                aria-label="Effacer la période"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Spacer */}
            <div className="flex-1" />

            {/* Transaction type select */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">Type :</span>
              <Select value={txType} onValueChange={(v) => setTxType(v as TxType)}>
                <SelectTrigger className="w-36 h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tous</SelectItem>
                  <SelectItem value="DEPOSIT">Dépôt</SelectItem>
                  <SelectItem value="WITHDRAWAL">Retrait</SelectItem>
                  <SelectItem value="TRANSFER">Transfert</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active filter label */}
          <p className="text-xs text-muted-foreground mt-2 pl-1">
            Affichage : <span className="font-semibold text-foreground">{activeLabel}</span>
            {txType !== "ALL" && (
              <> · type <span className="font-semibold text-foreground">{txType === "DEPOSIT" ? "Dépôt" : txType === "WITHDRAWAL" ? "Retrait" : "Transfert"}</span></>
            )}
          </p>
        </CardContent>
      </Card>

      {/* ── Stats row ── */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Déposé</CardTitle>
            <IconTile icon={DepositIcon} tone="accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{formatCurrency(summary.totalDeposited, "XAF")}</div>
            <p className="text-xs text-muted-foreground mt-1">+20.1% vs mois dernier</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Retiré</CardTitle>
            <IconTile icon={WithdrawIcon} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{formatCurrency(summary.totalWithdrawn, "XAF")}</div>
            <p className="text-xs text-muted-foreground mt-1">+10.1% vs mois dernier</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Taux de succès</CardTitle>
            <IconTile icon={ChartIcon} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{summary.successRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-1">Sur {summary.transactionCount} transactions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Frais payés</CardTitle>
            <IconTile icon={PercentIcon} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{formatCurrency(summary.totalFeesPaid, "XAF")}</div>
            <p className="text-xs text-muted-foreground mt-1">Frais de traitement</p>
          </CardContent>
        </Card>
      </div>

      {/* ── Chart + Recent Activity ── */}
      <div className="grid gap-6 md:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Volume (7 derniers jours)</CardTitle>
            <CardDescription>
              Volume agrégé toutes devises confondues (équivalent XAF)
            </CardDescription>
          </CardHeader>
          <CardContent className="pl-0">
            {isLoadingVolume ? (
              <Skeleton className="h-[300px] w-full" />
            ) : volumeData && volumeData.length > 0 ? (
              <div className="h-[300px] w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={volumeData} margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorDeposits" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorWithdrawals" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--chart-3))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--chart-3))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v / 1000}k`} />
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <RechartsTooltip
                      contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }}
                      itemStyle={{ color: "hsl(var(--foreground))" }}
                    />
                    <Area type="monotone" dataKey="deposits" stroke="hsl(var(--chart-1))" strokeWidth={2} fillOpacity={1} fill="url(#colorDeposits)" name="Dépôts" />
                    <Area type="monotone" dataKey="withdrawals" stroke="hsl(var(--chart-3))" fillOpacity={1} fill="url(#colorWithdrawals)" name="Retraits" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Aucune donnée de volume disponible
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-2 shrink-0">
            <div className="space-y-1">
              <CardTitle>Activité récente</CardTitle>
              <CardDescription>
                {filteredTransactions.length === 0
                  ? "Aucune transaction pour la période sélectionnée"
                  : `${filteredTransactions.length} transaction${filteredTransactions.length > 1 ? "s" : ""}`}
              </CardDescription>
            </div>
            <Link href="/transactions" className="text-sm font-medium text-primary-ink hover:underline shrink-0">
              Voir tout
            </Link>
          </CardHeader>
          <CardContent className="flex-1 overflow-hidden p-0">
            <div className="px-6 pb-4">
              <div className="space-y-4 mt-2">
                {filteredTransactions.length > 0 ? (
                  filteredTransactions.slice(0, 6).map((tx: any) => (
                    <div key={tx.id} className="flex items-center">
                      <div className={`mr-4 h-9 w-9 rounded-full flex items-center justify-center border flex-shrink-0 ${
                        tx.type === "DEPOSIT"
                          ? "bg-primary-soft text-primary-ink border-primary/30"
                          : tx.type === "WITHDRAWAL"
                          ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                          : "bg-amber-500/10 text-amber-500 border-amber-500/20"
                      }`}>
                        {tx.type === "DEPOSIT"
                          ? <ArrowDownRight className="h-4 w-4" />
                          : tx.type === "WITHDRAWAL"
                          ? <ArrowUpRight className="h-4 w-4" />
                          : <ArrowRightLeft className="h-4 w-4" />}
                      </div>
                      <div className="flex-1 space-y-0.5 min-w-0">
                        <p className="text-sm font-medium leading-none">
                          {tx.type === "DEPOSIT" ? "Dépôt" : tx.type === "WITHDRAWAL" ? "Retrait" : "Transfert"}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {formatDate(tx.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 ml-2">
                        <div className="font-semibold text-sm">
                          {tx.type === "WITHDRAWAL" ? "-" : "+"}{formatCurrency(tx.amount, tx.currency)}
                        </div>
                        {getStatusBadge(tx.status)}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-10 text-muted-foreground text-sm">
                    Aucune transaction trouvée pour cette période.
                  </div>
                )}
              </div>
            </div>
            {filteredTransactions.length > 0 && (
              <div className="px-6 pb-4 pt-1 border-t border-border/50">
                <Link
                  href="/transactions"
                  className="block w-full text-center text-sm font-medium text-primary-ink hover:underline py-1"
                >
                  Voir les {filteredTransactions.length} transactions →
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
    <SupportFloat />
    </>
  );
}
