import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { customFetch } from "@workspace/api-client-react";
import { Search, RotateCw, ChevronLeft, ChevronRight, ArrowUpRight, ShieldCheck, AlertTriangle, Copy, Check, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OperatorLogo } from "@/components/operator-logo";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";
import { useToast } from "@/hooks/use-toast";

interface RetryAttempt {
  reference: string;
  provider: string;
  status: string;
  submittedAt: string;
  completedAt: string | null;
  providerReference: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

interface ManualWithdrawalRow {
  id: number;
  type: "WITHDRAWAL";
  status: "PENDING";
  amount: number;
  fee: number;
  netAmount: number;
  currency: string;
  country: string | null;
  operator: string | null;
  phone: string | null;
  reference: string;
  provider: string | null;
  manualReason: string | null;
  createdAt: string;
  updatedAt: string;
  userId: number;
  userEmail: string;
  userName: string;
  availableProviders: string[];
  attempts: RetryAttempt[];
}

interface QueueResponse {
  total: number;
  page: number;
  limit: number;
  pages: number;
  withdrawals: ManualWithdrawalRow[];
}

interface RetryResponse {
  transactionId: number;
  attemptReference: string;
  provider: string;
  status: "PENDING" | "SUCCESS" | "FAILED";
  manualPending: boolean;
}

function amount(value: number, currency: string) {
  return `${value.toLocaleString("en-US", { maximumFractionDigits: currency === "USDT" ? 4 : 0 })} ${currency}`;
}

function date(value: string) {
  return new Date(value).toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function RetryControl({ row, onRetry, pending }: {
  row: ManualWithdrawalRow;
  onRetry: (row: ManualWithdrawalRow, provider: string) => void;
  pending: boolean;
}) {
  const [provider, setProvider] = useState("");
  const providers = row.availableProviders ?? [];
  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-52">
      <Select value={provider} onValueChange={setProvider} disabled={!providers.length || pending}>
        <SelectTrigger aria-label={`Choisir le fournisseur pour le retrait ${row.id}`} className="h-9">
          <SelectValue placeholder={providers.length ? "Choisir un fournisseur" : "Aucun fournisseur disponible"} />
        </SelectTrigger>
        <SelectContent>
          {providers.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button
        type="button"
        size="sm"
        className="h-9 gap-2 bg-[#315849] text-white hover:bg-[#264638]"
        disabled={!provider || pending}
        onClick={() => onRetry(row, provider)}
        data-testid={`button-retry-withdrawal-${row.id}`}
      >
        <RotateCw className={`h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`} />
        {pending ? "Envoi en cours…" : "Relancer le retrait"}
      </Button>
      {!providers.length && <p className="text-xs text-muted-foreground">Aucun fournisseur éligible pour cette transaction.</p>}
    </div>
  );
}

function CopyReference({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // The reference remains visible and selectable when clipboard access is unavailable.
    }
  }
  return (
    <button type="button" onClick={copy} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" aria-label="Copier la référence">
      {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copié" : "Copier"}
    </button>
  );
}

export default function AdminManualWithdrawals() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [retryingId, setRetryingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const queryKey = ["admin-manual-withdrawals", page, search];

  const { data, isLoading, isError, refetch, isFetching } = useQuery<QueueResponse>({
    queryKey,
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (search) params.set("search", search);
      return customFetch<QueueResponse>(`/api/admin/manual-withdrawals?${params}`);
    },
    placeholderData: (previous) => previous,
    refetchOnWindowFocus: true,
  });

  const retryMutation = useMutation({
    mutationFn: ({ id, provider }: { id: number; provider: string }) =>
      customFetch<RetryResponse>(`/api/admin/manual-withdrawals/${id}/retry`, {
        method: "POST",
        body: JSON.stringify({ provider }),
      }),
    onMutate: ({ id }) => setRetryingId(id),
    onSuccess: (result) => {
      toast({
        title: result.manualPending ? "Nouvelle tentative envoyée" : "Tentative traitée",
        description: `Référence ${result.attemptReference} · ${result.provider} · ${result.status === "PENDING" ? "En attente" : result.status === "SUCCESS" ? "Réussi" : "Échoué"}.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["admin-manual-withdrawals"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-pending-withdrawals-count"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-transaction", String(result.transactionId)] });
      void queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Relance impossible", description: error.message || "La demande n’a pas été envoyée. Réessayez." });
    },
    onSettled: () => setRetryingId(null),
  });

  function applySearch() {
    setSearch(searchInput.trim());
    setPage(1);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <header className="relative overflow-hidden rounded-2xl border border-[#d8e2d8] bg-[#f0f5ee] px-5 py-6 sm:px-7">
        <div className="absolute -right-8 -top-14 h-52 w-52 rounded-full border-[28px] border-[#dce8d9] opacity-70" aria-hidden="true" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/75 px-3 py-1 text-xs font-medium text-[#365847]">
              <ShieldCheck className="h-3.5 w-3.5" /> Opérations sécurisées
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#24372d] sm:text-3xl">Retraits à relancer</h1>
            <p className="mt-1 max-w-xl text-sm text-[#66766b]">Vérifiez le bénéficiaire et la référence d’origine avant de choisir un fournisseur éligible.</p>
          </div>
          <div className="rounded-xl border border-[#d9e2d7] bg-white/75 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-[#748276]">File manuelle</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-[#2f4d3d]" data-testid="text-manual-withdrawals-total">
              {data ? data.total.toLocaleString("en-US") : "—"}
            </p>
          </div>
        </div>
      </header>

      <section className="rounded-2xl border border-border/80 bg-card">
        <div className="flex flex-col gap-3 border-b border-border/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="font-semibold">En attente de traitement manuel</h2>
            <p className="text-xs text-muted-foreground">Chaque action crée une nouvelle tentative rattachée à la transaction.</p>
          </div>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && applySearch()}
                placeholder="Référence, nom, email…"
                className="h-9 pl-9"
                aria-label="Rechercher les retraits manuels"
                data-testid="input-manual-withdrawal-search"
              />
            </div>
            <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={applySearch} data-testid="button-search-manual-withdrawals">
              Rechercher
            </Button>
          </div>
        </div>

        {isError ? (
          <div className="flex flex-col items-center px-5 py-14 text-center" role="alert">
            <div className="mb-3 rounded-full bg-rose-50 p-3 text-rose-700"><AlertTriangle className="h-5 w-5" /></div>
            <h3 className="font-semibold">La file n’a pas pu être chargée</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Vérifiez votre connexion puis réessayez. Aucun retrait n’a été modifié.</p>
            <Button variant="outline" className="mt-4 gap-2" onClick={() => void refetch()}><RotateCw className="h-4 w-4" /> Réessayer</Button>
          </div>
        ) : isLoading ? (
          <div className="space-y-4 p-5" aria-label="Chargement des retraits">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center">
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-56" /><Skeleton className="h-3 w-32" /></div>
                <Skeleton className="h-16 w-full sm:w-48" />
              </div>
            ))}
          </div>
        ) : !data?.withdrawals?.length ? (
          <div className="flex flex-col items-center px-5 py-14 text-center" data-testid="empty-manual-withdrawals">
            <div className="mb-4 rounded-full bg-[#edf3eb] p-4 text-[#42634e]"><Clock3 className="h-6 w-6" /></div>
            <h3 className="font-semibold">{search ? "Aucun résultat" : "Tout est à jour"}</h3>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {search ? "Aucun retrait en attente ne correspond à cette recherche." : "Aucun retrait manuel n’attend de nouvelle tentative."}
            </p>
            {search && <Button variant="ghost" className="mt-2" onClick={() => { setSearch(""); setSearchInput(""); setPage(1); }}>Effacer la recherche</Button>}
          </div>
        ) : (
          <>
            <div className={`divide-y divide-border/70 ${isFetching ? "opacity-70" : ""}`}>
              {data.withdrawals.map((row) => {
                const country = row.country ? COUNTRIES.find((item) => item.code === row.country) : null;
                return (
                  <article key={row.id} className="p-4 sm:p-5" data-testid={`row-manual-withdrawal-${row.id}`}>
                    <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className="border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-100">En attente</Badge>
                          <span className="text-xs text-muted-foreground">Transaction #{row.id}</span>
                          <span className="text-xs text-muted-foreground">· {date(row.createdAt)}</span>
                        </div>
                        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate text-base font-semibold">{row.userName || row.userEmail}</p>
                            <p className="break-all text-sm text-muted-foreground">{row.userEmail}</p>
                          </div>
                          <div className="sm:text-right">
                            <p className="font-mono text-xl font-semibold tabular-nums">{amount(row.amount, row.currency)}</p>
                            <p className="text-xs text-muted-foreground">Net à envoyer {amount(row.netAmount, row.currency)}</p>
                          </div>
                        </div>
                        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-[#f7f8f5] p-3 sm:grid-cols-2 xl:grid-cols-4">
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Référence d’origine</p>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <span className="break-all font-mono text-xs font-medium">{row.reference}</span><CopyReference value={row.reference} />
                            </div>
                          </div>
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Bénéficiaire</p>
                            <p className="mt-1 font-mono text-sm font-medium">{row.phone || "Non renseigné"}</p>
                          </div>
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Pays / opérateur</p>
                            <div className="mt-1 flex items-center gap-2 text-sm">
                              {row.operator && <OperatorLogo operator={row.operator} size="sm" decorative />}
                              <span>{country?.name ?? row.country ?? "—"}{row.operator ? ` · ${OPERATOR_LABELS[row.operator] ?? row.operator}` : ""}</span>
                            </div>
                          </div>
                          <div>
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Motif manuel</p>
                            <p className="mt-1 break-words text-sm">{row.manualReason || "Traitement fournisseur requis"}</p>
                          </div>
                        </div>
                        {row.attempts?.length > 0 && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">Tentatives précédentes</span>
                            {row.attempts.slice(-3).map((attempt) => (
                              <span key={attempt.reference} className="rounded-md border bg-background px-2 py-1 font-mono">
                                {attempt.provider} · {attempt.status} · {attempt.reference}
                              </span>
                            ))}
                          </div>
                        )}
                        <Link href={`/admin/transactions/${row.id}`} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#42634e] hover:underline">
                          Voir le détail complet <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </div>
                      <div className="border-t border-border/70 pt-4 xl:w-56 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Nouvelle tentative</p>
                        <RetryControl
                          row={row}
                          pending={retryingId === row.id && retryMutation.isPending}
                          onRetry={(target, provider) => {
                            const accepted = window.confirm(
                              `Confirmer la relance du retrait #${target.id} (${target.reference}) vers ${target.phone || "le bénéficiaire enregistré"} avec ${provider} ?`,
                            );
                            if (accepted) retryMutation.mutate({ id: target.id, provider });
                          }}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            <footer className="flex flex-col gap-3 border-t border-border/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-xs text-muted-foreground">
                {data.total.toLocaleString("en-US")} retrait{data.total === 1 ? "" : "s"} · Page {data.page} sur {Math.max(data.pages, 1)}
              </p>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <Button variant="outline" size="sm" className="gap-1" disabled={page <= 1 || isFetching} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                  <ChevronLeft className="h-4 w-4" /> Précédent
                </Button>
                <Button variant="outline" size="sm" className="gap-1" disabled={page >= data.pages || isFetching} onClick={() => setPage((current) => Math.min(data.pages, current + 1))}>
                  Suivant <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
