import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { COUNTRIES } from "@/lib/countries";
import { Button } from "@/components/ui/button";
import { Search, ChevronRight, ShieldCheck, Users, Wallet, TrendingUp, Ban, ChevronLeft } from "lucide-react";

const PAGE_SIZE = 30;

interface AdminUser {
  id: number;
  email: string;
  name: string;
  phone: string | null;
  country: string | null;
  role: string;
  status: string;
  createdAt: string;
  wallets: Array<{ currency: string; balance: string }>;
  totalBalanceXaf: number | null;
  totalBalanceXafEstimated: boolean;
  kycStatus: string;
  kybStatus: string;
  effectiveRates: { DEPOSIT: number; WITHDRAWAL: number; TRANSFER: number };
  hasCustomFees: boolean;
}

function getCountryFlag(code: string | null) {
  if (!code) return "🌍";
  return COUNTRIES.find((c) => c.code === code)?.flag ?? "🌍";
}

function getCountryName(code: string | null) {
  if (!code) return null;
  return COUNTRIES.find((c) => c.code === code)?.name ?? code;
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function totalBalance(wallets: Array<{ currency: string; balance: string }>) {
  return wallets.filter((w) => parseFloat(w.balance) > 0);
}

const VERIFICATION_STATUS_CONFIG: Record<string, { label: string; dot: string; tone: string }> = {
  APPROVED: { label: "validé", dot: "bg-green-500", tone: "border-green-200 bg-green-50 text-green-800 dark:border-green-900/70 dark:bg-green-950/40 dark:text-green-200" },
  VERIFIED: { label: "validé", dot: "bg-green-500", tone: "border-green-200 bg-green-50 text-green-800 dark:border-green-900/70 dark:bg-green-950/40 dark:text-green-200" },
  PENDING: { label: "en attente", dot: "bg-amber-500", tone: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200" },
  REJECTED: { label: "refusé", dot: "bg-red-500", tone: "border-red-200 bg-red-50 text-red-800 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200" },
  PARTIAL: { label: "partiel", dot: "bg-blue-500", tone: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-200" },
  NONE: { label: "non vérifié", dot: "bg-muted-foreground/50", tone: "border-border bg-muted/70 text-muted-foreground" },
  NOT_STARTED: { label: "non vérifié", dot: "bg-muted-foreground/50", tone: "border-border bg-muted/70 text-muted-foreground" },
};

function VerificationBadge({ kind, status, userId }: { kind: "KYC" | "KYB"; status: string; userId: number }) {
  const config = VERIFICATION_STATUS_CONFIG[status.toUpperCase()] ?? VERIFICATION_STATUS_CONFIG.NOT_STARTED;
  return (
    <span
      className={`inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full border px-2 text-[10px] font-medium leading-none ${config.tone}`}
      data-testid={`badge-${kind.toLowerCase()}-status-${userId}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {kind} {config.label}
    </span>
  );
}

function UserAvatar({ name, isAdmin }: { name: string; isAdmin: boolean }) {
  return (
    <div className="relative flex-shrink-0">
      <div className={`h-11 w-11 rounded-full flex items-center justify-center text-sm font-bold ${isAdmin ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
        {name.charAt(0).toUpperCase()}
      </div>
      {isAdmin && (
        <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center ring-2 ring-background">
          <ShieldCheck className="h-2.5 w-2.5" />
        </div>
      )}
    </div>
  );
}

export default function AdminUsers() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<{ users: AdminUser[] }>({
    queryKey: ["admin-users"],
    queryFn: () => customFetch<{ users: AdminUser[] }>("/api/admin/users"),
  });

  const filtered = (data?.users ?? []).filter((u) => {
    const q = search.toLowerCase();
    return !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.phone ?? "").includes(q);
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const totalUsers = data?.users.length ?? 0;
  const adminCount = data?.users.filter((u) => u.role === "ADMIN").length ?? 0;
  const withBalanceCount = data?.users.filter((u) => u.wallets.some((w) => parseFloat(w.balance) > 0)).length ?? 0;
  const customFeeCount = data?.users.filter((u) => u.hasCustomFees).length ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Utilisateurs</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {isLoading ? "Chargement…" : `${totalUsers} compte${totalUsers > 1 ? "s" : ""} enregistré${totalUsers > 1 ? "s" : ""}`}
          </p>
        </div>
      </div>

      {/* Stats bar */}
      {isLoading ? (
        <div className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Chargement des statistiques" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="min-w-0 rounded-xl border bg-card p-2.5 sm:p-3">
              <Skeleton className="mb-2 h-7 w-7 rounded-lg bg-muted-foreground/15 sm:h-9 sm:w-9" />
              <Skeleton className="mb-1 h-3 w-12 max-w-full bg-muted-foreground/15" />
              <Skeleton className="h-5 w-8 bg-muted-foreground/20" />
            </div>
          ))}
        </div>
      ) : totalUsers > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="flex min-w-0 items-center gap-2 rounded-xl border bg-card p-2.5 sm:gap-3 sm:p-3">
            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 sm:flex">
              <Users className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] text-muted-foreground sm:text-xs">Total</p>
              <p className="text-base font-bold leading-tight sm:text-lg">{totalUsers}</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-xl border bg-card p-2.5 sm:gap-3 sm:p-3">
            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-50 sm:flex">
              <Wallet className="h-4 w-4 text-green-600 dark:text-green-300" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] text-muted-foreground sm:text-xs">Avec solde</p>
              <p className="text-base font-bold leading-tight sm:text-lg">{withBalanceCount}</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2 rounded-xl border bg-card p-2.5 sm:gap-3 sm:p-3">
            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 sm:flex">
              <TrendingUp className="h-4 w-4 text-amber-600 dark:text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] text-muted-foreground sm:text-xs">Frais perso</p>
              <p className="text-base font-bold leading-tight sm:text-lg">{customFeeCount}</p>
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Rechercher par nom, email ou téléphone…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="h-11 rounded-xl bg-card pl-9 text-sm sm:text-base"
        />
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-2.5" aria-label="Chargement des utilisateurs" aria-hidden="true">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border bg-card p-3.5 sm:gap-4 sm:p-4">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full bg-muted-foreground/15 sm:h-11 sm:w-11" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-40 max-w-[75%] bg-muted-foreground/20" />
                <Skeleton className="h-3 w-56 max-w-[95%] bg-muted-foreground/15" />
                <Skeleton className="h-2.5 w-32 max-w-[60%] bg-muted-foreground/10" />
              </div>
              <Skeleton className="h-4 w-4 shrink-0 rounded-full bg-muted-foreground/15" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Users className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{search ? "Aucun résultat" : "Aucun utilisateur"}</p>
          {search && <p className="text-sm mt-1">Essayez un autre terme de recherche.</p>}
        </div>
      ) : (
        <div className="space-y-2.5">
          {paginated.map((user) => {
            const activeWallets = totalBalance(user.wallets);
            const countryName = getCountryName(user.country);

            return (
              <Link
                key={user.id}
                href={`/admin/users/${user.id}`}
                className="group block min-w-0 rounded-2xl border border-card-border bg-card px-3.5 py-3.5 transition-colors hover:border-primary/45 hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 sm:py-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  {/* Avatar */}
                  <UserAvatar name={user.name} isAdmin={user.role === "ADMIN"} />

                  {/* Main info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className={`break-words text-[13px] font-semibold leading-tight sm:text-sm ${user.status === "BANNED" ? "text-red-600 dark:text-red-400" : ""}`}>{user.name}</span>
                      {user.role === "ADMIN" && (
                        <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-primary-ink border-primary/30 bg-primary/15 font-medium">
                          Admin
                        </Badge>
                      )}
                      {user.status === "BANNED" && (
                        <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-red-700 border-red-200 bg-red-50 font-medium gap-0.5 dark:text-red-300 dark:border-red-900/70 dark:bg-red-950/40">
                          <Ban className="h-2.5 w-2.5" />Banni
                        </Badge>
                      )}
                      {user.hasCustomFees && (
                        <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-amber-700 border-amber-200 bg-amber-50 font-medium dark:text-amber-200 dark:border-amber-900/70 dark:bg-amber-950/40">
                          Frais perso
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground sm:text-xs">{user.email}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                      <VerificationBadge kind="KYC" status={user.kycStatus} userId={user.id} />
                      <VerificationBadge kind="KYB" status={user.kybStatus} userId={user.id} />
                      {countryName && (
                        <span className="inline-flex min-w-0 items-center gap-1 text-[10px] leading-tight text-muted-foreground sm:text-[11px]">
                          <span>{getCountryFlag(user.country)}</span>
                          <span className="truncate">{countryName}</span>
                        </span>
                      )}
                      <span className="text-[10px] leading-tight text-muted-foreground sm:text-[11px]">{fmtDate(user.createdAt)}</span>
                    </div>
                  </div>

                  {/* Wallets summary (right side) */}
                  <div className="hidden shrink-0 flex-col items-end gap-1 text-right sm:flex">
                    {activeWallets.length > 0 ? (
                      activeWallets.map((w) => (
                        <span key={w.currency} className="text-xs font-semibold tabular-nums text-foreground">
                          {parseFloat(w.balance).toLocaleString("en-US", { minimumFractionDigits: w.currency === "USDT" ? 4 : 0, maximumFractionDigits: w.currency === "USDT" ? 4 : 0 })} <span className="text-muted-foreground font-normal">{w.currency}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">Aucun solde</span>
                    )}
                  </div>

                  {/* Arrow */}
                  <ChevronRight className="mt-3 h-4 w-4 shrink-0 text-muted-foreground/50 transition-colors group-hover:text-muted-foreground" />
                </div>

                <div className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border/60 pt-2.5 pl-[52px] sm:hidden">
                  {user.phone && <span className="min-w-0 truncate text-[10px] text-muted-foreground">{user.phone}</span>}
                  <div className="flex min-w-0 items-center gap-1.5 text-right">
                    <Wallet className="h-3 w-3 shrink-0 text-muted-foreground/75" />
                    {user.totalBalanceXaf == null ? (
                      <span className="text-[10px] text-muted-foreground">Taux indisponible</span>
                    ) : (
                      <span className="whitespace-nowrap text-[10px] font-semibold tabular-nums text-foreground">
                        {user.totalBalanceXafEstimated && <span aria-hidden="true">≈ </span>}
                        {Math.round(user.totalBalanceXaf).toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR")} <span className="font-medium text-muted-foreground">FCFA</span>
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between gap-2 pb-2">
          <p className="text-xs text-muted-foreground">
            {(currentPage - 1) * PAGE_SIZE + 1} à {Math.min(currentPage * PAGE_SIZE, filtered.length)} sur {filtered.length} utilisateur{filtered.length > 1 ? "s" : ""}
            {search ? ` pour "${search}"` : ""}
          </p>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline" size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs font-medium px-2">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline" size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
