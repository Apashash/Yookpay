import "./_group.css";
import { Search, ShieldCheck, Users } from "lucide-react";
import { PreviewShell } from "./_shared/PreviewShell";
import { Skeleton } from "@/components/ui/skeleton";

export function CurrentUsers() {
  return (
    <PreviewShell>
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight">Utilisateurs</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Chargement…</p>
        </header>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <div className="h-11 rounded-xl border bg-card pl-9" />
        </div>
        <div className="space-y-2">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="flex items-center gap-4 rounded-xl border bg-card p-4">
              <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="h-3 w-56 max-w-full" />
              </div>
              {item === 0 && <ShieldCheck className="h-4 w-4 shrink-0 text-primary-ink" />}
            </div>
          ))}
        </div>
      </div>
    </PreviewShell>
  );
}
