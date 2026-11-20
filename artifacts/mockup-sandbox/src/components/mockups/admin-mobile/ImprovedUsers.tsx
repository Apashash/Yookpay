import "./_group.css";
import { useMemo, useState } from "react";
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Clock3,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PreviewShell } from "./_shared/PreviewShell";

type KycStatus = "NONE" | "PENDING" | "PARTIAL";

interface AdminUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  country: string;
  role: "USER" | "ADMIN";
  status: "ACTIVE" | "BANNED";
  createdAt: string;
  wallets: { currency: string; balance: string }[];
  kycStatus: KycStatus;
  hasCustomFees: boolean;
}

const users: AdminUser[] = [
  {
    id: 4102,
    name: "Aminata Diallo",
    email: "aminata.diallo@kërpay.sn",
    phone: "+221 77 408 26 19",
    country: "Sénégal",
    role: "USER",
    status: "ACTIVE",
    createdAt: "2025-02-14T09:18:00Z",
    wallets: [{ currency: "XOF", balance: "184500" }],
    kycStatus: "PENDING",
    hasCustomFees: false,
  },
  {
    id: 4101,
    name: "Kofi Mensah",
    email: "kofi.mensah@akosua.gh",
    phone: "+233 24 621 83 07",
    country: "Ghana",
    role: "USER",
    status: "ACTIVE",
    createdAt: "2025-02-12T16:42:00Z",
    wallets: [
      { currency: "GHS", balance: "2470" },
      { currency: "USDT", balance: "83.2914" },
    ],
    kycStatus: "PARTIAL",
    hasCustomFees: true,
  },
  {
    id: 4098,
    name: "Chiamaka Okafor",
    email: "chiamaka.okafor@ezi.ng",
    phone: "+234 803 592 71 46",
    country: "Nigeria",
    role: "USER",
    status: "ACTIVE",
    createdAt: "2025-02-09T11:05:00Z",
    wallets: [{ currency: "NGN", balance: "0" }],
    kycStatus: "NONE",
    hasCustomFees: false,
  },
  {
    id: 4095,
    name: "Moussa Traoré",
    email: "moussa.traore@faso-buro.bf",
    phone: "+226 70 14 82 63",
    country: "Burkina Faso",
    role: "USER",
    status: "BANNED",
    createdAt: "2025-02-06T08:31:00Z",
    wallets: [{ currency: "XOF", balance: "12000" }],
    kycStatus: "NONE",
    hasCustomFees: false,
  },
  {
    id: 4091,
    name: "Nia Kamau",
    email: "nia.kamau@baraka.co.ke",
    phone: "+254 712 908 355",
    country: "Kenya",
    role: "USER",
    status: "ACTIVE",
    createdAt: "2025-02-03T13:27:00Z",
    wallets: [{ currency: "KES", balance: "38600" }],
    kycStatus: "PENDING",
    hasCustomFees: false,
  },
  {
    id: 4088,
    name: "Yao Kouassi",
    email: "yao.kouassi@ivoire.ci",
    phone: "+225 07 08 44 19 32",
    country: "Côte d’Ivoire",
    role: "ADMIN",
    status: "ACTIVE",
    createdAt: "2025-01-28T10:12:00Z",
    wallets: [],
    kycStatus: "PARTIAL",
    hasCustomFees: true,
  },
];

const kycMeta: Record<KycStatus, { label: string; icon: typeof CheckCircle2; tone: string }> = {
  PENDING: {
    label: "En attente",
    icon: Clock3,
    tone: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200",
  },
  PARTIAL: {
    label: "Partiel",
    icon: CircleDashed,
    tone: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-200",
  },
  NONE: {
    label: "Non vérifié",
    icon: CircleDashed,
    tone: "border-border bg-muted/70 text-muted-foreground",
  },
};

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatBalance(value: string, currency: string) {
  const amount = Number(value);
  return amount.toLocaleString("fr-FR", {
    maximumFractionDigits: currency === "USDT" ? 4 : 0,
  });
}

function LoadingRows() {
  return (
    <div aria-label="Chargement des utilisateurs" className="space-y-2">
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="flex items-center gap-3 rounded-2xl border border-card-border bg-card px-3 py-3 shadow-[0_1px_2px_hsl(var(--foreground)/.025)] sm:px-4"
        >
          <Skeleton className="h-10 w-10 shrink-0 rounded-full bg-primary/20" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-32 max-w-[72%] bg-muted-foreground/15" />
            <Skeleton className="h-3 w-48 max-w-[92%] bg-muted-foreground/10" />
            <div className="flex gap-2 pt-0.5">
              <Skeleton className="h-4 w-20 rounded-full bg-primary/15" />
              <Skeleton className="h-4 w-16 rounded-full bg-muted-foreground/10" />
            </div>
          </div>
          <Skeleton className="h-4 w-4 shrink-0 bg-muted-foreground/10" />
        </div>
      ))}
    </div>
  );
}

export function ImprovedUsers() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const pageSize = 30;

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return users;
    return users.filter((user) =>
      [user.name, user.email, user.phone].some((value) =>
        value.toLocaleLowerCase().includes(query),
      ),
    );
  }, [search]);
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageUsers = filteredUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <PreviewShell>
      <div className="mx-auto max-w-4xl space-y-5 pb-8 sm:space-y-6">
        <header className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-ink">
              Panneau administrateur
            </p>
            <h1 className="text-[26px] font-bold leading-tight tracking-[-0.04em] sm:text-3xl">
              Utilisateurs
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted-foreground">
                {loading
                  ? "Chargement des comptes…"
                  : `${filteredUsers.length} compte${filteredUsers.length > 1 ? "s" : ""} enregistré${filteredUsers.length > 1 ? "s" : ""}`}
              </p>
              <span className="rounded-full border border-card-border bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                Données fictives
              </span>
            </div>
          </div>
          <div className="mb-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-primary/25 bg-primary/15 text-primary-ink">
            <Users className="h-[18px] w-[18px]" />
          </div>
        </header>

        <div className="relative">
          <Search
            aria-hidden="true"
            className="absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-muted-foreground"
          />
          <input
            aria-label="Rechercher un utilisateur"
            placeholder="Nom, e-mail ou téléphone"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="h-12 w-full rounded-2xl border border-input bg-card pl-10 pr-4 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/75 focus:border-primary-ink/50 focus:ring-2 focus:ring-primary/25"
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-border/80 pb-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-6 items-center rounded-lg bg-primary/20 px-2 text-[11px] font-semibold text-primary-ink">
              Comptes
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {filteredUsers.length} résultat{filteredUsers.length === 1 ? "" : "s"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLoading((value) => !value)}
            className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-pressed={loading}
          >
            {loading ? "Voir les comptes" : "Aperçu chargement"}
          </button>
        </div>

        {loading ? (
          <LoadingRows />
        ) : pageUsers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/70 px-5 py-10 text-center">
            <Search className="mx-auto mb-2 h-5 w-5 text-muted-foreground/70" />
            <p className="text-sm font-semibold">Aucun résultat</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Essayez un nom, une adresse e-mail ou un téléphone différent.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {pageUsers.map((user) => {
              const kyc = kycMeta[user.kycStatus];
              const KycIcon = kyc.icon;
              const wallets = user.wallets.filter((wallet) => Number(wallet.balance) > 0);
              return (
                <a
                  key={user.id}
                  href={`/admin/users/${user.id}`}
                  className="group block min-w-0 rounded-2xl border border-card-border bg-card px-3.5 py-3.5 shadow-[0_1px_2px_hsl(var(--foreground)/.025)] transition hover:border-primary/45 hover:bg-card/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4 sm:py-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-[12px] font-bold tracking-wide ${
                        user.role === "ADMIN"
                          ? "bg-primary text-primary-foreground"
                          : "bg-primary/15 text-primary-ink"
                      }`}
                    >
                      {initials(user.name)}
                      {user.role === "ADMIN" && (
                        <span className="absolute -bottom-1 -right-1 flex h-[17px] w-[17px] items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground">
                          <ShieldCheck className="h-[10px] w-[10px]" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <h2
                          className={`min-w-0 flex-1 truncate text-[14px] font-semibold leading-5 tracking-[-0.015em] ${
                            user.status === "BANNED" ? "text-destructive" : "text-foreground"
                          }`}
                          title={user.name}
                        >
                          {user.name}
                        </h2>
                        {user.role === "ADMIN" && (
                          <span className="shrink-0 rounded-md border border-primary/35 bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold leading-none text-primary-ink">
                            Admin
                          </span>
                        )}
                        {user.status === "BANNED" && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-destructive/20 bg-destructive/10 px-1.5 py-0.5 text-[9px] font-semibold leading-none text-destructive">
                            <Ban className="h-2.5 w-2.5" />
                            Banni
                          </span>
                        )}
                      </div>
                      <p
                        className="mt-0.5 truncate text-[12px] leading-4 text-muted-foreground"
                        title={user.email}
                      >
                        {user.email}
                      </p>

                      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        <span
                          className={`inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full border px-2 text-[10px] font-medium ${kyc.tone}`}
                        >
                          <KycIcon className="h-3 w-3" />
                          {kyc.label}
                        </span>
                        {user.hasCustomFees && (
                          <span className="inline-flex h-[22px] shrink-0 items-center rounded-full border border-amber-200 bg-amber-50 px-2 text-[10px] font-medium text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
                            Frais perso
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[10px] leading-4 text-muted-foreground">
                        <span className="inline-flex min-w-0 items-center gap-1">
                          <MapPin className="h-3 w-3 shrink-0 text-muted-foreground/75" />
                          <span className="truncate">{user.country}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <CalendarDays className="h-3 w-3 shrink-0 text-muted-foreground/75" />
                          {formatDate(user.createdAt)}
                        </span>
                      </div>
                    </div>

                    <ChevronRight className="mt-3 h-4 w-4 shrink-0 text-muted-foreground/55 transition group-hover:translate-x-0.5 group-hover:text-primary-ink" />
                  </div>

                  <div className="mt-3 flex min-w-0 items-center justify-between gap-2 border-t border-border/60 pt-2.5 pl-[52px]">
                    <span className="text-[10px] text-muted-foreground">{user.phone}</span>
                    <div className="flex min-w-0 items-center gap-1.5 text-right">
                      <Wallet className="h-3 w-3 shrink-0 text-muted-foreground/75" />
                      {wallets.length ? (
                        <span className="flex min-w-0 flex-wrap justify-end gap-x-1.5 text-[10px] font-semibold tabular-nums text-foreground">
                          {wallets.map((wallet) => (
                            <span key={wallet.currency} className="whitespace-nowrap">
                              {formatBalance(wallet.balance, wallet.currency)}{" "}
                              <span className="font-medium text-muted-foreground">{wallet.currency}</span>
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">Aucun solde</span>
                      )}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        )}

        {!loading && filteredUsers.length > 0 && (
          <footer className="flex items-center justify-between gap-3 pt-0.5">
            <p className="min-w-0 truncate text-[11px] text-muted-foreground">
              {filteredUsers.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredUsers.length)} sur{" "}
              {filteredUsers.length} compte{filteredUsers.length === 1 ? "" : "s"}
            </p>
            {totalPages > 1 && (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={currentPage === 1}
                  aria-label="Page précédente"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:text-foreground disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-1.5 text-[11px] font-medium tabular-nums">
                  {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                  disabled={currentPage === totalPages}
                  aria-label="Page suivante"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition hover:text-foreground disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </footer>
        )}
      </div>
    </PreviewShell>
  );
}
