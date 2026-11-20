import "./_group.css";
import { ArrowDownCircle, ArrowRightLeft, ArrowUpCircle, BadgeDollarSign, Building2, CheckCircle2, Clock, ShieldCheck, TrendingUp, UserCheck, Users } from "lucide-react";
import { PreviewShell } from "./_shared/PreviewShell";
import { Skeleton } from "@/components/ui/skeleton";

function CurrentStat({ icon: Icon, tone }: { icon: typeof Users; tone: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></div>
      <div className="mt-4"><Skeleton className="mb-1 h-8 w-28" /><Skeleton className="h-3 w-20" /></div>
    </div>
  );
}

export function CurrentOverview() {
  return (
    <PreviewShell showVerification>
      <div className="space-y-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10"><ShieldCheck className="h-6 w-6 text-primary-ink" /></div>
          <div><h1 className="text-2xl font-bold tracking-tight">Vue d’ensemble</h1><p className="text-sm text-muted-foreground">Tableau de bord YookPay</p></div>
        </div>
        <section>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Activité financière</p>
          <div className="grid grid-cols-2 gap-3">
            <CurrentStat icon={TrendingUp} tone="bg-green-50 text-green-600" />
            <CurrentStat icon={BadgeDollarSign} tone="bg-emerald-50 text-emerald-600" />
          </div>
        </section>
        <section className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex items-center justify-between border-b bg-muted/30 px-5 py-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Détail de la marge YookPay</p>
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="grid grid-cols-2 divide-x">
            {[ArrowDownCircle, ArrowUpCircle].map((Icon, i) => (
              <div key={i} className="px-5 py-4">
                <div className="mb-2 flex items-center gap-2"><Icon className="h-4 w-4 text-primary-ink" /><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{i === 0 ? "Dépôts" : "Retraits"}</span></div>
                <Skeleton className="mt-1 h-7 w-28" /><p className="mt-1 text-xs text-muted-foreground">Marge perçue sur {i === 0 ? "dépôts" : "retraits"}</p>
              </div>
            ))}
          </div>
        </section>
        <section>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Utilisateurs</p>
          <div className="grid grid-cols-2 gap-3">
            <CurrentStat icon={Users} tone="bg-primary/15 text-primary-ink" />
            <CurrentStat icon={ArrowRightLeft} tone="bg-muted text-foreground" />
          </div>
        </section>
        <section>
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">KYC / KYB</p>
          <div className="grid grid-cols-2 gap-3">
            <CurrentStat icon={Clock} tone="bg-amber-50 text-amber-600" />
            <CurrentStat icon={Building2} tone="bg-orange-50 text-orange-600" />
            <CurrentStat icon={UserCheck} tone="bg-green-50 text-green-600" />
            <CurrentStat icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
          </div>
        </section>
      </div>
    </PreviewShell>
  );
}
