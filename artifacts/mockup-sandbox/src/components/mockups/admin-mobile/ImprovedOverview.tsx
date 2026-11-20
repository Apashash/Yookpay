import "./_group.css";
import {
  ArrowDownCircle,
  ArrowRightLeft,
  ArrowUpCircle,
  BadgeDollarSign,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileCheck2,
  History,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { PreviewShell } from "./_shared/PreviewShell";

type OverviewProps = {
  loading?: boolean;
};

const snapshot = {
  totalVolume: "184,6 M F",
  successTx: "2 418",
  totalMargin: "1,27 M F",
  marginRate: "0,69 %",
  totalFees: "1,84 M F",
  depositMargin: "846 K F",
  withdrawalMargin: "421 K F",
  currencies: [
    { currency: "XOF", volume: "126,8 M", count: "1 642", margin: "884 K", deposits: "602 K", withdrawals: "282 K" },
    { currency: "NGN", volume: "41,2 M", count: "583", margin: "271 K", deposits: "176 K", withdrawals: "95 K" },
    { currency: "GHS", volume: "16,6 M", count: "193", margin: "115 K", deposits: "68 K", withdrawals: "47 K" },
  ],
  users: "8 426",
  customFees: "138",
  totalTx: "2 561",
  pendingKyc: "24",
  pendingKyb: "7",
  verifiedKyc: "7 918",
  verifiedKyb: "312",
};

const shortcuts = [
  { href: "/admin/users", label: "Gérer les utilisateurs", detail: "Comptes, frais et rôles", icon: Users },
  { href: "/admin/kyc", label: "File KYC / KYB", detail: "Examiner les documents soumis", icon: FileCheck2 },
  { href: "/admin/transactions", label: "Historique des transactions", detail: "Consulter et filtrer les opérations", icon: History },
  { href: "/admin/exchanges", label: "Échanges USDT", detail: "Demandes de conversion USDT → Fiat", icon: ArrowRightLeft },
];

function Placeholder({ className = "" }: { className?: string }) {
  return (
    <span
      aria-label="Chargement"
      className={`block animate-pulse rounded-md bg-muted-foreground/20 ${className}`}
    />
  );
}

function Value({ loading, children, className = "" }: { loading: boolean; children: string; className?: string }) {
  return loading ? (
    <Placeholder className={`h-6 w-24 ${className}`} />
  ) : (
    <span className={className}>{children}</span>
  );
}

function SectionHeading({ children, trailing, id }: { children: string; trailing?: string; id?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 id={id} className="text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">{children}</h2>
      {trailing && <span className="text-xs text-muted-foreground">{trailing}</span>}
    </div>
  );
}

function MetricCard({
  title,
  value,
  supporting,
  icon: Icon,
  loading,
  emphasis = false,
}: {
  title: string;
  value: string;
  supporting: string;
  icon: typeof TrendingUp;
  loading: boolean;
  emphasis?: boolean;
}) {
  return (
    <div className={`min-w-0 rounded-2xl border border-card-border bg-card p-4 sm:p-5 ${emphasis ? "sm:col-span-1" : ""}`}>
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-ink">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <p className="text-xs font-medium leading-tight text-muted-foreground">{title}</p>
      </div>
      <div className="mt-3">
        <Value loading={loading} className="text-[clamp(1.2rem,5vw,1.65rem)] font-semibold leading-none tracking-tight tabular-nums">
          {value}
        </Value>
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{supporting}</p>
      </div>
    </div>
  );
}

function OverviewStat({
  icon: Icon,
  label,
  value,
  extra,
  tone = "neutral",
  loading,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  extra?: string;
  tone?: "neutral" | "pending" | "verified";
  loading: boolean;
}) {
  const toneClass = tone === "pending"
    ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
    : tone === "verified"
      ? "bg-primary-soft text-primary-ink"
      : "bg-muted text-muted-foreground";
  return (
    <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-card-border/80 bg-card px-3 py-3">
      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${toneClass}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] leading-tight text-muted-foreground">{label}</p>
        <div className="mt-1 font-semibold tabular-nums">
          <Value loading={loading} className="text-base leading-none">{value}</Value>
        </div>
        {extra && <p className="mt-1 text-[10px] text-muted-foreground">{extra}</p>}
      </div>
    </div>
  );
}

export function ImprovedOverview({ loading = false }: OverviewProps) {
  return (
    <PreviewShell showVerification>
      <div className="mx-auto max-w-5xl space-y-6 pb-8 sm:space-y-8">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-ink">Administration</p>
            <h1 className="text-[1.65rem] font-semibold leading-tight tracking-tight sm:text-3xl">Vue d’ensemble</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted-foreground">Tableau de bord YookPay</p>
              <span className="rounded-full border border-card-border bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                Données fictives
              </span>
            </div>
          </div>
        </header>

        <section aria-labelledby="finance-title">
          <SectionHeading id="finance-title">Activité financière</SectionHeading>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <MetricCard
              title="Volume traité"
              value={snapshot.totalVolume}
              supporting={`${snapshot.successTx} transactions réussies`}
              icon={TrendingUp}
              loading={loading}
              emphasis
            />
            <MetricCard
              title="Marge YookPay nette"
              value={snapshot.totalMargin}
              supporting={`Taux moyen ${snapshot.marginRate}`}
              icon={BadgeDollarSign}
              loading={loading}
            />
          </div>
        </section>

        <section aria-labelledby="margin-title" className="overflow-hidden rounded-2xl border border-card-border bg-card">
          <div className="flex items-center justify-between gap-3 border-b border-border/80 bg-muted/40 px-4 py-3 sm:px-5">
            <h2 id="margin-title" className="text-xs font-semibold">Détail de la marge YookPay</h2>
            <p className="text-[10px] text-muted-foreground sm:text-xs">
              Total brut&nbsp;: <Value loading={loading}>{snapshot.totalFees}</Value>
            </p>
          </div>
          <div className="grid grid-cols-2 divide-x divide-border/80">
            {[
              { label: "Dépôts", value: snapshot.depositMargin, detail: "Marge perçue sur dépôts", icon: ArrowDownCircle },
              { label: "Retraits", value: snapshot.withdrawalMargin, detail: "Marge perçue sur retraits", icon: ArrowUpCircle },
            ].map(({ label, value, detail, icon: Icon }) => (
              <div key={label} className="min-w-0 px-4 py-3.5 sm:px-5">
                <div className="mb-2 flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                  <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
                </div>
                <Value loading={loading} className="text-lg font-semibold tracking-tight tabular-nums">{`+${value}`}</Value>
                <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="currency-title">
          <SectionHeading id="currency-title">Marge par devise</SectionHeading>
          <div className="overflow-hidden rounded-2xl border border-card-border bg-card" aria-busy={loading}>
            <div className="hidden grid-cols-[1.15fr_1fr_1fr] gap-3 border-b border-border/80 bg-muted/40 px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:grid">
              <span>Devise / volume</span><span>Transactions</span><span className="text-right">Marge nette</span>
            </div>
            <div className="divide-y divide-border/70">
              {loading ? (
                [0, 1, 2].map((row) => (
                  <div key={row} className="flex items-center gap-3 px-4 py-3.5">
                    <Placeholder className="h-9 w-9 shrink-0 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <Placeholder className="h-3.5 w-14" />
                      <Placeholder className="h-3 w-36 max-w-full" />
                    </div>
                    <Placeholder className="h-4 w-20" />
                  </div>
                ))
              ) : snapshot.currencies.map((row) => (
                <div key={row.currency} className="px-4 py-3.5 sm:grid sm:grid-cols-[1.15fr_1fr_1fr] sm:items-center sm:gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-[10px] font-bold text-primary-ink">
                      {row.currency}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{row.currency}</p>
                      <p className="text-[11px] text-muted-foreground">Volume&nbsp;: {row.volume} {row.currency}</p>
                    </div>
                    <div className="ml-auto text-right sm:hidden">
                      <p className="text-sm font-semibold tabular-nums text-primary-ink">+{row.margin}</p>
                      <p className="text-[10px] text-muted-foreground">Marge nette</p>
                    </div>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 pl-12 text-[11px] sm:mt-0 sm:pl-0">
                    <p className="text-muted-foreground"><span className="sm:hidden">Opérations&nbsp;: </span>{row.count} transactions</p>
                    <p className="text-right text-muted-foreground sm:text-left">
                      <span className="text-primary-ink">↓ {row.deposits}</span>
                      <span className="mx-1 opacity-50">/</span>
                      <span>↑ {row.withdrawals}</span>
                    </p>
                  </div>
                  <div className="hidden text-right text-sm font-semibold tabular-nums text-primary-ink sm:block">+{row.margin} {row.currency}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="grid gap-6 sm:grid-cols-2 sm:gap-5">
          <section aria-labelledby="users-title">
            <SectionHeading id="users-title">Utilisateurs</SectionHeading>
            <div className="grid grid-cols-2 gap-2.5">
              <OverviewStat icon={Users} label="Comptes inscrits" value={snapshot.users} extra={`${snapshot.customFees} avec frais perso`} loading={loading} />
              <OverviewStat icon={ArrowRightLeft} label="Transactions totales" value={snapshot.totalTx} extra={`${snapshot.successTx} réussies`} loading={loading} />
            </div>
          </section>
          <section aria-labelledby="compliance-title">
            <SectionHeading id="compliance-title">KYC / KYB</SectionHeading>
            <div className="grid grid-cols-2 gap-2.5">
              <OverviewStat icon={Clock3} label="KYC en attente" value={snapshot.pendingKyc} tone="pending" loading={loading} />
              <OverviewStat icon={Building2} label="KYB en attente" value={snapshot.pendingKyb} tone="pending" loading={loading} />
              <OverviewStat icon={UserCheck} label="KYC validés" value={snapshot.verifiedKyc} tone="verified" loading={loading} />
              <OverviewStat icon={CheckCircle2} label="KYB validés" value={snapshot.verifiedKyb} tone="verified" loading={loading} />
            </div>
          </section>
        </div>

        <section aria-labelledby="shortcuts-title">
          <SectionHeading id="shortcuts-title">Accès rapide</SectionHeading>
          <nav aria-label="Accès rapide" className="overflow-hidden rounded-2xl border border-card-border bg-card">
            {shortcuts.map(({ href, label, detail, icon: Icon }, index) => (
              <a
                key={href}
                href={href}
                className={`group flex min-h-[60px] items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${index > 0 ? "border-t border-border/70" : ""}`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-ink">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold leading-tight">{label}</span>
                  <span className="mt-1 block text-[11px] leading-tight text-muted-foreground">{detail}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </a>
            ))}
          </nav>
        </section>
        <div className="flex items-center gap-2 border-t border-border/70 pt-4 text-[10px] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-primary-ink" aria-hidden="true" />
          Espace administrateur YookPay
        </div>
      </div>
    </PreviewShell>
  );
}
