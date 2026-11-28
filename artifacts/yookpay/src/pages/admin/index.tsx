import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { AdminQueryErrorDetail } from "@/components/admin/admin-query-error-detail";
import { useLanguage } from "@/components/language-provider";
import {
  Users, FileCheck, ArrowRightLeft, ShieldCheck,
  ChevronRight, TrendingUp, BadgeDollarSign, CheckCircle2, History,
  ArrowDownCircle, ArrowUpCircle, Clock, UserCheck, Building2, Wallet,
} from "lucide-react";

interface AdminStats {
  totalUsers: number;
  pendingKyc: number;
  totalTx: number;
  customFees: number;
  successTx: number;
  totalVolume: number;
  totalMargin: number;
  totalFees: number;
  depositMargin: number;
  withdrawalMargin: number;
  verifiedUsers: number;
  pendingKycProfiles:  number;
  pendingKybProfiles:  number;
  verifiedKycProfiles: number;
  verifiedKybProfiles: number;
  totalWalletBalanceXaf: number | null;
  totalWalletBalanceXafEstimated: boolean;
  pendingTransactionsXaf: number | null;
  pendingTransactionsXafEstimated: boolean;
  pendingTransactionCount: number;
  byCurrency: Array<{
    currency: string;
    volume: number;
    margin: number;
    fees: number;
    depositMargin: number;
    withdrawalMargin: number;
    count: number;
  }>;
}

function fmtAmount(n: number) {
  return Math.round(n).toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR");
}

function fmtXafTotal(amount: number | null, estimated: boolean) {
  if (amount == null) return "Taux indisponible";
  const formatted = Math.round(amount).toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR");
  return `${estimated ? "≈ " : ""}${formatted} FCFA`;
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  colorClass,
  isLoading,
  href,
}: {
  label: string;
  value: string | number | undefined;
  sub?: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  isLoading: boolean;
  href?: string;
}) {
  const inner = (
    <div className={`relative min-w-0 rounded-2xl border bg-card p-3.5 sm:p-5 ${href ? "group cursor-pointer transition-all hover:border-primary/30 hover:shadow-md" : ""}`}>
      <div className="flex items-start justify-between">
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${colorClass}`}>
          <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
        </div>
        {href && <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors mt-1" />}
      </div>
      <div className="mt-3 min-w-0 sm:mt-4">
        {isLoading ? (
          <>
            <Skeleton className="mb-1 h-7 w-24 bg-muted-foreground/20 sm:h-8 sm:w-28" />
            <Skeleton className="h-3 w-20 bg-muted-foreground/15" />
            {sub && <Skeleton className="mt-1 h-3 w-28 max-w-full bg-muted-foreground/10" />}
          </>
        ) : (
          <>
            <p className="break-words text-xl font-bold leading-tight tracking-tight tabular-nums sm:text-2xl">{value ?? 0}</p>
            <p className="mt-1 text-xs leading-snug text-muted-foreground sm:text-sm">{label}</p>
            {sub && <p className="mt-1 text-[11px] leading-snug text-muted-foreground/80 sm:text-xs">{sub}</p>}
          </>
        )}
      </div>
    </div>
  );

  return href ? <Link href={href}>{inner}</Link> : inner;
}

export default function AdminDashboard() {
  const { language } = useLanguage();
  const { data, error, isLoading, isFetching, refetch } = useQuery<AdminStats>({
    queryKey: ["admin-stats"],
    queryFn: () => customFetch<AdminStats>("/api/admin/stats"),
    retry: false,
  });

  const marginRate = data && data.totalVolume > 0
    ? ((data.totalMargin / data.totalVolume) * 100).toFixed(2)
    : "—";

  if (!isLoading && !data) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl border bg-card p-6 text-center" role="alert">
        <h1 className="text-lg font-semibold">Le tableau de bord n’a pas pu charger les données.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {language === "fr" ? "Détail du problème :" : "Failure details:"}
        </p>
        <div className="mt-4 flex justify-center">
          <AdminQueryErrorDetail error={error} endpoint="/api/admin/stats" />
        </div>
        <Button className="mt-4" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? "Chargement…" : "Réessayer"}
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 sm:space-y-7" aria-busy={isLoading}>
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <ShieldCheck className="h-5 w-5 text-primary sm:h-6 sm:w-6" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Vue d'ensemble</h1>
          <p className="text-muted-foreground text-sm">Tableau de bord YookPay</p>
        </div>
      </div>

      {/* Soldes globaux des utilisateurs */}
      <div>
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground sm:mb-3 sm:text-xs">Soldes des utilisateurs</p>
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            label="Solde disponible total"
            value={data ? fmtXafTotal(data.totalWalletBalanceXaf, data.totalWalletBalanceXafEstimated) : undefined}
            sub="Tous les comptes, en FCFA"
            icon={Wallet}
            colorClass="bg-primary/15 text-primary-ink"
            isLoading={isLoading}
          />
          <StatCard
            label="Transactions en cours"
            value={data ? fmtXafTotal(data.pendingTransactionsXaf, data.pendingTransactionsXafEstimated) : undefined}
            sub={data
              ? `${data.pendingTransactionCount.toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR")} transaction${data.pendingTransactionCount === 1 ? "" : "s"} · total en cours, converti en FCFA`
              : "Total des montants en cours, converti en FCFA"}
            icon={Clock}
            colorClass="bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300"
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* Activité financière */}
      <div>
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground sm:mb-3 sm:text-xs">Activité financière</p>
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            label="Volume traité"
            value={data ? fmtAmount(data.totalVolume) + " F" : undefined}
            sub={`${data?.successTx ?? 0} transaction${(data?.successTx ?? 0) > 1 ? "s" : ""} réussies`}
            icon={TrendingUp}
            colorClass="bg-green-50 text-green-600 dark:bg-green-950/40 dark:text-green-300"
            isLoading={isLoading}
          />
          <StatCard
            label="Marge YookPay nette"
            value={data ? fmtAmount(data.totalMargin) + " F" : undefined}
            sub={`Taux moyen ${marginRate}%`}
            icon={BadgeDollarSign}
            colorClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* Détail de la marge YookPay sur les dépôts et retraits */}
      <div className="bg-card border rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b bg-muted/30 px-3.5 py-3 sm:px-5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground sm:text-xs">Détail de la marge YookPay</p>
          {isLoading ? (
            <Skeleton className="h-4 w-24 bg-muted-foreground/15" />
          ) : (
            <span className="text-[11px] text-muted-foreground sm:text-xs">Total brut : {fmtAmount(data?.totalFees ?? 0)} F</span>
          )}
        </div>
        <div className="grid grid-cols-2 divide-x">
          <div className="min-w-0 px-3.5 py-4 sm:px-5">
            <div className="flex items-center gap-2 mb-1">
              <ArrowDownCircle className="h-4 w-4 text-primary-ink" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Dépôts</span>
            </div>
            {isLoading ? (
              <Skeleton className="mt-1 h-7 w-24 max-w-full bg-muted-foreground/20 sm:w-28" />
            ) : (
              <p className="break-words text-base font-bold text-foreground tabular-nums sm:text-xl">
                +{fmtAmount(data?.depositMargin ?? 0)} F
              </p>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">Marge perçue sur dépôts</p>
          </div>
          <div className="min-w-0 px-3.5 py-4 sm:px-5">
            <div className="flex items-center gap-2 mb-1">
              <ArrowUpCircle className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Retraits</span>
            </div>
            {isLoading ? (
              <Skeleton className="mt-1 h-7 w-24 max-w-full bg-muted-foreground/20 sm:w-28" />
            ) : (
              <p className="break-words text-base font-bold text-foreground tabular-nums sm:text-xl">
                +{fmtAmount(data?.withdrawalMargin ?? 0)} F
              </p>
            )}
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">Marge perçue sur retraits</p>
          </div>
        </div>
      </div>

      {/* Détail par devise */}
      {!isLoading && (data?.byCurrency?.length ?? 0) > 0 && (
        <div className="bg-card border rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b bg-muted/30">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Marge par devise</p>
          </div>
          <div className="divide-y">
            {(data?.byCurrency ?? []).map((row) => (
              <div key={row.currency} className="px-3.5 py-3.5 sm:px-5">
                <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:gap-3">
                  <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <span className="text-[10px] font-bold text-primary sm:text-xs">{row.currency}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{row.currency}</p>
                    <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">{row.count} transactions · Volume : {fmtAmount(row.volume)} {row.currency}</p>
                  </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-emerald-700 tabular-nums dark:text-emerald-300 sm:text-sm">+{fmtAmount(row.margin)} {row.currency}</p>
                    <p className="text-[10px] text-muted-foreground sm:text-xs">Marge nette</p>
                  </div>
                </div>
                {/* Dépôt / Retrait breakdown */}
                <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-1 pl-10 sm:pl-11">
                  <div className="flex items-center gap-1.5">
                    <ArrowDownCircle className="h-3 w-3 text-primary-ink flex-shrink-0" />
                    <span className="text-xs text-muted-foreground">Dép. : </span>
                    <span className="text-xs font-semibold text-foreground tabular-nums">{fmtAmount(row.depositMargin)} {row.currency}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ArrowUpCircle className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                    <span className="text-xs text-muted-foreground">Ret. : </span>
                    <span className="text-xs font-semibold text-foreground tabular-nums">{fmtAmount(row.withdrawalMargin)} {row.currency}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Utilisateurs */}
      <div>
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground sm:mb-3 sm:text-xs">Utilisateurs</p>
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            label="Comptes inscrits"
            value={data?.totalUsers}
            sub={`dont ${data?.customFees ?? 0} avec frais perso`}
            icon={Users}
            colorClass="bg-primary/15 text-primary-ink"
            isLoading={isLoading}
            href="/admin/users"
          />
          <StatCard
            label="Transactions totales"
            value={data?.totalTx}
            sub={`${data?.successTx ?? 0} réussies`}
            icon={ArrowRightLeft}
            colorClass="bg-muted text-foreground"
            isLoading={isLoading}
            href="/admin/transactions"
          />
        </div>
      </div>

      {/* KYC / KYB */}
      <div>
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground sm:mb-3 sm:text-xs">KYC / KYB</p>
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            label="KYC en attente"
            value={data?.pendingKycProfiles}
            icon={Clock}
            colorClass="bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300"
            isLoading={isLoading}
            href="/admin/kyc"
          />
          <StatCard
            label="KYB en attente"
            value={data?.pendingKybProfiles}
            icon={Building2}
            colorClass="bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300"
            isLoading={isLoading}
            href="/admin/kyc"
          />
          <StatCard
            label="KYC validés"
            value={data?.verifiedKycProfiles}
            icon={UserCheck}
            colorClass="bg-green-50 text-green-600 dark:bg-green-950/40 dark:text-green-300"
            isLoading={isLoading}
            href="/admin/kyc"
          />
          <StatCard
            label="KYB validés"
            value={data?.verifiedKybProfiles}
            icon={CheckCircle2}
            colorClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
            isLoading={isLoading}
            href="/admin/kyc"
          />
        </div>
      </div>

      {/* Quick access */}
      <div>
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground sm:mb-3 sm:text-xs">Accès rapide</p>
        <div className="bg-card border rounded-2xl overflow-hidden divide-y">
          {[
            { href: "/admin/users",        label: "Gérer les utilisateurs",     desc: "Voir, modifier les frais et les rôles",    icon: Users },
            { href: "/admin/kyc",          label: "File KYC / KYB",             desc: "Valider ou rejeter les documents soumis",  icon: FileCheck },
            { href: "/admin/transactions", label: "Historique des transactions", desc: "Consulter et filtrer toutes les transactions", icon: History },
            { href: "/admin/fees",         label: "Grille des frais",            desc: "Configurer les frais et taux de conversion USDT", icon: BadgeDollarSign },
          ].map((item) => (
            <Link key={item.href} href={item.href}>
              <div className="group flex cursor-pointer items-center gap-3 px-3.5 py-3.5 transition-colors hover:bg-muted/40 sm:gap-4 sm:px-5 sm:py-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                  <item.icon className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug">{item.label}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground sm:text-xs">{item.desc}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
