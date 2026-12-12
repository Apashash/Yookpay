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
  ArrowRightLeft,
  CalendarIcon,
  X,
} from "lucide-react";
import { IconTile, DepositIcon, WithdrawIcon, ChartIcon } from "@/components/product-icons";
import { WalletCardGrid } from "@/components/wallet-card-grid";
import type { WalletDisplayItem } from "@/lib/wallet-display";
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
import { enUS, fr } from "date-fns/locale";
import type { DateRange } from "react-day-picker";
import { useLanguage } from "@/components/language-provider";

type Period = "day" | "week" | "month" | "year" | "custom";
type TxType = "ALL" | "DEPOSIT" | "WITHDRAWAL" | "TRANSFER";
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
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const dateLocale = language === "en" ? enUS : fr;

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

  const { data: wallets = [] } = useQuery<WalletDisplayItem[]>({
    queryKey: ["dashboard-wallets"],
    queryFn: () => customFetch<WalletDisplayItem[]>("/api/wallets"),
    refetchInterval: 15_000,
  });

  const { data: volumeData, isLoading: isLoadingVolume } = useGetVolumeChart({
    query: { queryKey: getGetVolumeChartQueryKey() },
  });

  const primaryCountry = (user as { country?: string | null } | null)?.country ?? null;

  const filteredTransactions = useMemo(() => {
    if (!summary) return [];
    return summary.recentTransactions.filter((tx: any) => {
      return txType === "ALL" || tx.type === txType;
    });
  }, [summary, txType]);

  function rangeLabel(): string {
    if (period !== "custom") {
      const labels: Record<Period, string> = {
        day: t("dashboard.period.today"),
        week: t("dashboard.period.week"),
        month: t("dashboard.period.month"),
        year: t("dashboard.period.year"),
        custom: "",
      };
      return labels[period];
    }
    if (customRange?.from && customRange?.to) {
      return `${format(customRange.from, "d MMM", { locale: dateLocale })} → ${format(customRange.to, "d MMM yyyy", { locale: dateLocale })}`;
    }
    if (customRange?.from) return format(customRange.from, "d MMM yyyy", { locale: dateLocale });
    return t("dashboard.period.choose");
  }
  const activeLabel = rangeLabel();

  const PERIODS: { key: Period; label: string }[] = [
    { key: "day",   label: t("dashboard.period.day") },
    { key: "week",  label: t("dashboard.period.weekShort") },
    { key: "month", label: t("dashboard.period.monthShort") },
    { key: "year",  label: t("dashboard.period.yearShort") },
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
        <div className="grid min-w-0 gap-6 md:grid-cols-7">
          <Card className="col-span-1 min-w-0 md:col-span-4">
            <CardHeader>
              <Skeleton className="h-6 w-[150px] mb-2" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[300px] w-full" />
            </CardContent>
          </Card>
          <Card className="col-span-1 min-w-0 md:col-span-3">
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
        return <Badge className="bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 border-emerald-500/20">{t("dashboard.status.success")}</Badge>;
      case "PENDING":
        return <Badge className="bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 border-amber-500/20">{t("dashboard.status.pending")}</Badge>;
      case "FAILED":
        return <Badge className="bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 border-rose-500/20">{t("dashboard.status.failed")}</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <>
    <div className="min-w-0 space-y-6">

      {/* ── Wallet Balance Cards ── */}
      <WalletCardGrid wallets={wallets} primaryCountry={primaryCountry} />

      {/* ── Filter Bar ── */}
      <Card className="border-border/60">
        <CardContent className="py-4 px-4">
          <div className="flex flex-wrap items-center gap-2">

            {/* Period quick-select pills */}
            <div className="grid w-full min-w-0 grid-cols-4 items-center gap-1 rounded-lg bg-muted/50 p-1 sm:flex sm:w-auto">
              {PERIODS.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => { setPeriod(key); setCustomRange(undefined); }}
                  className={`min-w-0 whitespace-nowrap px-1.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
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
                      ? `${format(customRange.from, "d MMM", { locale: dateLocale })} → ${format(customRange.to, "d MMM yyyy", { locale: dateLocale })}`
                      : format(customRange.from, "d MMM yyyy", { locale: dateLocale })
                    : t("dashboard.period.monthShort")}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <div className="p-3 border-b border-border">
                  <p className="text-xs text-muted-foreground font-medium">{t("dashboard.period.rangeTitle")}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{t("dashboard.period.rangeHelp")}</p>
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
                aria-label={t("dashboard.period.clear")}
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Spacer */}
            <div className="flex-1" />

            {/* Transaction type select */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-medium whitespace-nowrap">{t("dashboard.filter.type")}</span>
              <Select value={txType} onValueChange={(v) => setTxType(v as TxType)}>
                <SelectTrigger className="w-36 h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("dashboard.filter.all")}</SelectItem>
                  <SelectItem value="DEPOSIT">{t("dashboard.activity.deposit")}</SelectItem>
                  <SelectItem value="WITHDRAWAL">{t("dashboard.activity.withdraw")}</SelectItem>
                  <SelectItem value="TRANSFER">{t("dashboard.activity.transfer")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Active filter label */}
          <p className="text-xs text-muted-foreground mt-2 pl-1">
            {t("dashboard.filter.showing")} <span className="font-semibold text-foreground">{activeLabel}</span>
            {txType !== "ALL" && (
              <> · {t("dashboard.filter.typeLabel")} <span className="font-semibold text-foreground">{txType === "DEPOSIT" ? t("dashboard.activity.deposit") : txType === "WITHDRAWAL" ? t("dashboard.activity.withdraw") : t("dashboard.activity.transfer")}</span></>
            )}
          </p>
        </CardContent>
      </Card>

      {/* ── Stats row ── */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t("dashboard.stats.depositTotal")}</CardTitle>
            <IconTile icon={DepositIcon} tone="accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{formatCurrency(summary.totalDeposited, "XAF")}</div>
            <p className="text-xs text-muted-foreground mt-1">+20.1% {t("dashboard.stats.vsLastMonth")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t("dashboard.stats.withdrawTotal")}</CardTitle>
            <IconTile icon={WithdrawIcon} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{formatCurrency(summary.totalWithdrawn, "XAF")}</div>
            <p className="text-xs text-muted-foreground mt-1">+10.1% {t("dashboard.stats.vsLastMonth")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t("dashboard.stats.successRate")}</CardTitle>
            <IconTile icon={ChartIcon} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{summary.successRate.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground mt-1">{t("dashboard.stats.of")} {summary.transactionCount} {t("dashboard.transactions")}</p>
          </CardContent>
        </Card>
      </div>

      {/* ── Chart + Recent Activity ── */}
      <div className="grid min-w-0 gap-6 md:grid-cols-7">
        <Card className="col-span-1 min-w-0 md:col-span-4">
          <CardHeader>
            <CardTitle>{t("dashboard.volume.title")}</CardTitle>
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
                    <Area type="monotone" dataKey="deposits" stroke="hsl(var(--chart-1))" strokeWidth={2} fillOpacity={1} fill="url(#colorDeposits)" name={t("dashboard.chart.deposits")} />
                    <Area type="monotone" dataKey="withdrawals" stroke="hsl(var(--chart-3))" fillOpacity={1} fill="url(#colorWithdrawals)" name={t("dashboard.chart.withdrawals")} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                {t("dashboard.volume.empty")}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1 min-w-0 md:col-span-3 flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-2 shrink-0">
            <div className="space-y-1">
              <CardTitle>{t("dashboard.activity.title")}</CardTitle>
              <CardDescription>
                {filteredTransactions.length === 0
                  ? t("dashboard.activity.noneForPeriod")
                  : `${filteredTransactions.length} ${filteredTransactions.length > 1 ? t("dashboard.activity.transactionPlural") : t("dashboard.activity.transactionSingular")}`}
              </CardDescription>
            </div>
            <Link href="/transactions" className="text-sm font-medium text-primary-ink hover:underline shrink-0">
              {t("dashboard.activity.viewAll")}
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
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium leading-none">
                            {tx.type === "DEPOSIT" ? "Dépôt" : tx.type === "WITHDRAWAL" ? "Retrait" : "Transfert"}
                          </p>
                          {tx.isApiPayment && (
                            <span className="inline-flex items-center rounded-full border border-indigo-500/30 bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                              API
                            </span>
                          )}
                        </div>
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
                    {t("dashboard.activity.empty")}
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
                  {t("dashboard.activity.viewTransactions")} {filteredTransactions.length} {t("dashboard.transactions")} →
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
