import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { customFetch } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { OperatorLogo } from "@/components/operator-logo";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowDownLeft, ArrowUpRight, ArrowLeftRight,
  ChevronLeft, ChevronDown, Copy, Check, ExternalLink,
  CheckCircle2, XCircle, Clock, Loader2, ShieldAlert, Code2,
} from "lucide-react";
import { useState } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

interface AdminTxDetail {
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
  providerReference: string | null;
  feeRate: number | null;
  isApiPayment?: boolean;
  merchantReference?: string | null;
  webhookUrl?: string | null;
  transactionNotificationUrl?: string | null;
  userWebhookUrl?: string | null;
  metadata: unknown;
  createdAt: string;
  updatedAt: string;
  userId: number;
  userAccountNumber: string;
  userEmail: string;
  userName: string;
}

interface ProviderRetryAttempt {
  reference: string;
  provider: string;
  status: string;
  submittedAt: string;
  completedAt: string | null;
  providerReference: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

type ActionType = "SUCCESS" | "FAILED" | "PENDING";

interface ActionDialog {
  type: ActionType;
}

function formatAmount(n: number, currency: string) {
  const dec = currency === "USDT" ? 4 : 0;
  return n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + " " + currency;
}

function fmtDate(d: string) {
  return new Date(d).toLocaleString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", {
    day: "2-digit", month: "long", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "SUCCESS": return <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/20">Réussi</Badge>;
    case "PENDING": return <Badge className="bg-amber-500/15 text-amber-600 border-amber-500/20">En attente</Badge>;
    case "FAILED":  return <Badge className="bg-red-500/15 text-red-600 border-red-500/20">Échoué</Badge>;
    case "EXPIRED": return <Badge className="bg-gray-500/15 text-gray-600 border-gray-500/20">Expiré</Badge>;
    default:        return <Badge variant="outline">{status}</Badge>;
  }
}

function TypeIcon({ type }: { type: string }) {
  if (type === "DEPOSIT")    return <ArrowDownLeft  className="h-5 w-5 text-emerald-500" />;
  if (type === "WITHDRAWAL") return <ArrowUpRight   className="h-5 w-5 text-rose-500" />;
  return <ArrowLeftRight className="h-5 w-5 text-primary-ink" />;
}

function typeLabel(t: string) {
  if (t === "DEPOSIT")    return "Dépôt";
  if (t === "WITHDRAWAL") return "Retrait";
  if (t === "TRANSFER")   return "Transfert";
  return t;
}

function CopyButton({
  text,
  label = "Copier",
  showLabel = false,
}: {
  text: string;
  label?: string;
  showLabel?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        variant: "destructive",
        title: "Copie impossible",
        description: "Le presse-papiers n’est pas accessible dans ce navigateur.",
      });
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? `${label} — copié` : label}
      title={copied ? "Copié" : label}
      className="inline-flex flex-shrink-0 items-center justify-center gap-1.5 rounded-md border bg-background px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
      {showLabel && (copied ? "Copié" : "Copier")}
    </button>
  );
}

function CollapsibleJsonSection({
  title,
  data,
  emptyMessage,
}: {
  title: string;
  data: unknown;
  emptyMessage: string;
}) {
  const serialized = data == null ? "" : JSON.stringify(data, null, 2) ?? String(data);

  return (
    <details className="group rounded-2xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 [&::-webkit-details-marker]:hidden">
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {title}
        </span>
        <ChevronDown className="h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-5 pb-5">
        {data == null ? (
          <p className="text-sm text-muted-foreground">{emptyMessage}</p>
        ) : (
          <>
            <div className="flex justify-end">
              <CopyButton text={serialized} label={`Copier ${title.toLowerCase()}`} showLabel />
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-muted p-3 font-mono text-xs">
              {serialized}
            </pre>
          </>
        )}
      </div>
    </details>
  );
}

function getProviderResponse(tx: AdminTxDetail): Record<string, unknown> | null {
  const metadata =
    tx.metadata && typeof tx.metadata === "object" && !Array.isArray(tx.metadata)
      ? tx.metadata as Record<string, unknown>
      : null;
  const providerCode = String(metadata?.provider ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const response: Record<string, unknown> = {};

  if (tx.providerReference) response.providerTransactionId = tx.providerReference;

  for (const [key, value] of Object.entries(metadata ?? {})) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    const isGenericProviderResponse = [
      "providerresponse",
      "providerstatus",
      "providertransactionid",
      "providerrequestid",
      "providererror",
    ].includes(normalizedKey);
    const isProviderStatusField =
      providerCode.length > 0 &&
      normalizedKey.startsWith(providerCode) &&
      /(status|transactionid|requestid|response|error|lastverifiedat)/.test(normalizedKey);

    if (isGenericProviderResponse || isProviderStatusField) {
      response[key] = value;
    }
  }

  return Object.keys(response).length > 0 ? response : null;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <span className="text-sm text-muted-foreground flex-shrink-0 w-36">{label}</span>
      <div className="text-sm font-medium text-right flex-1">{children}</div>
    </div>
  );
}

const ACTION_CONFIG: Record<ActionType, {
  label: string;
  description: string;
  confirmLabel: string;
  icon: React.ReactNode;
  btnClass: string;
}> = {
  SUCCESS: {
    label: "Confirmer",
    description: "Marquer cette transaction comme réussie. Le solde du wallet sera crédité si c'est un dépôt.",
    confirmLabel: "Confirmer la transaction",
    icon: <CheckCircle2 className="h-4 w-4" />,
    btnClass: "bg-emerald-600 hover:bg-emerald-700 text-white",
  },
  FAILED: {
    label: "Rejeter",
    description: "Marquer cette transaction comme échouée. Le wallet sera remboursé si c'est un retrait en attente.",
    confirmLabel: "Rejeter la transaction",
    icon: <XCircle className="h-4 w-4" />,
    btnClass: "bg-rose-600 hover:bg-rose-700 text-white",
  },
  PENDING: {
    label: "Mettre en attente",
    description: "Remettre cette transaction en attente pour traitement ultérieur.",
    confirmLabel: "Remettre en attente",
    icon: <Clock className="h-4 w-4" />,
    btnClass: "bg-amber-600 hover:bg-amber-700 text-white",
  },
};

export default function AdminTransactionDetail() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [dialog, setDialog] = useState<ActionDialog | null>(null);
  const [notes, setNotes]   = useState("");

  const { data: tx, isLoading, error } = useQuery<AdminTxDetail>({
    queryKey: ["admin-transaction", id],
    queryFn: () => customFetch<AdminTxDetail>(`/api/admin/transactions/${id}`),
    enabled: !!id,
  });

  const mutation = useMutation({
    mutationFn: ({ status, notes }: { status: ActionType; notes: string }) =>
      customFetch(`/api/admin/transactions/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, notes: notes || undefined }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-transaction", id] });
      queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
      toast({ title: "Statut mis à jour", description: "La transaction a été mise à jour avec succès." });
      setDialog(null);
      setNotes("");
    },
    onError: (err: Error) => {
      toast({ variant: "destructive", title: "Erreur", description: err.message || "Impossible de mettre à jour le statut." });
    },
  });

  function handleConfirm() {
    if (!dialog) return;
    mutation.mutate({ status: dialog.type, notes });
  }

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (error || !tx) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16 text-muted-foreground">
        <p>Transaction introuvable.</p>
        <Link href="/admin/transactions">
          <Button variant="outline" size="sm" className="mt-4 gap-1.5">
            <ChevronLeft className="h-3.5 w-3.5" /> Retour à l'historique
          </Button>
        </Link>
      </div>
    );
  }

  const country = tx.country ? COUNTRIES.find((c) => c.code === tx.country) : null;
  const canManage = tx.type === "DEPOSIT" || tx.type === "WITHDRAWAL";
  const availableActions = (["SUCCESS", "FAILED", "PENDING"] as ActionType[]).filter((a) => a !== tx.status);
  const metadata =
    tx.metadata && typeof tx.metadata === "object" && !Array.isArray(tx.metadata)
      ? tx.metadata as Record<string, unknown>
      : null;
  const providerResponse = getProviderResponse(tx);
  const hasProvider = Boolean(metadata?.provider || tx.providerReference);
  const retryAttempts = Array.isArray(metadata?.providerRetryAttempts)
    ? metadata.providerRetryAttempts as ProviderRetryAttempt[]
    : [];

  return (
    <>
      {/* Confirmation dialog */}
      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o) { setDialog(null); setNotes(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {dialog && ACTION_CONFIG[dialog.type].icon}
              {dialog && ACTION_CONFIG[dialog.type].label}
            </DialogTitle>
            <DialogDescription>
              {dialog && ACTION_CONFIG[dialog.type].description}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Transaction :</span>{" "}
              <span className="font-mono font-medium">{tx.reference}</span>
            </div>
            <Textarea
              placeholder="Note optionnelle (visible dans les métadonnées)…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="text-sm resize-none"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialog(null); setNotes(""); }} disabled={mutation.isPending}>
              Annuler
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={mutation.isPending}
              className={dialog ? ACTION_CONFIG[dialog.type].btnClass : ""}
            >
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {dialog && ACTION_CONFIG[dialog.type].confirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="max-w-2xl mx-auto space-y-5">
        {/* Back */}
        <Link href="/admin/transactions">
          <button className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ChevronLeft className="h-4 w-4" /> Retour à l'historique
          </button>
        </Link>

        {/* Hero */}
        <div className="bg-card border rounded-2xl p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-muted flex items-center justify-center">
                <TypeIcon type={tx.type} />
              </div>
              <div>
                <p className="text-lg font-bold">{typeLabel(tx.type)}</p>
                {tx.type !== "DEPOSIT" && (
                  <p className="text-sm text-muted-foreground">#{tx.id}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {tx.isApiPayment && (
                <Badge className="gap-1 border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <Code2 className="h-3 w-3" />
                  Paiement API
                </Badge>
              )}
              <StatusBadge status={tx.status} />
            </div>
          </div>

          {/* Big amount */}
          <div className="text-center py-4 border rounded-xl bg-muted/20">
            <p className="text-3xl font-bold tabular-nums">{formatAmount(tx.amount, tx.currency)}</p>
            <p className="text-sm text-muted-foreground mt-1">Montant brut</p>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <div className="rounded-xl border p-3 text-center">
              <p className="text-xs text-muted-foreground">Frais</p>
              <p className="font-semibold tabular-nums mt-0.5">{formatAmount(tx.fee, tx.currency)}</p>
              {tx.feeRate != null && <p className="text-xs text-muted-foreground">{(tx.feeRate * 100).toFixed(2)} %</p>}
            </div>
            <div className="rounded-xl border p-3 text-center">
              <p className="text-xs text-muted-foreground">Net perçu</p>
              <p className="font-semibold tabular-nums mt-0.5">{formatAmount(tx.netAmount, tx.currency)}</p>
            </div>
          </div>
        </div>

        {/* Details */}
        <div className="bg-card border rounded-2xl p-5 space-y-0 divide-y">
          {tx.isApiPayment && (
            <Row label="Source">
              <Badge className="gap-1 border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Code2 className="h-3 w-3" />
                Paiement API
              </Badge>
            </Row>
          )}

          <Row label="Réf. YookPay">
            <div className="flex items-center justify-end gap-1.5">
              <span className="font-mono text-xs break-all">{tx.reference}</span>
              <CopyButton text={tx.reference} />
            </div>
          </Row>

          {tx.merchantReference && (
            <Row label="Réf. site marchand">
              <div className="flex items-center justify-end gap-1.5">
                <span className="font-mono text-xs break-all">{tx.merchantReference}</span>
                <CopyButton text={tx.merchantReference} label="Copier la référence du site marchand" />
              </div>
            </Row>
          )}

          {tx.isApiPayment && (
            <Row label="URL webhook">
              {tx.webhookUrl ? (
                <div className="flex items-center justify-end gap-1.5">
                  <span className="font-mono text-xs break-all">{tx.webhookUrl}</span>
                  <CopyButton text={tx.webhookUrl} label="Copier l'URL webhook" />
                </div>
              ) : (
                <span className="text-muted-foreground">Non configurée</span>
              )}
            </Row>
          )}

          {tx.providerReference && (
            <Row label="Réf. fournisseur">
              <div className="flex items-center justify-end gap-1.5">
                <span className="font-mono text-xs break-all">{tx.providerReference}</span>
                <CopyButton text={tx.providerReference} label="Copier la référence fournisseur" />
              </div>
            </Row>
          )}

          {retryAttempts.length > 0 && (
            <section className="border-t py-4" data-testid="section-provider-retry-attempts">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Historique des relances</p>
                  <p className="text-xs text-muted-foreground">Référence d’origine : <span className="font-mono">{tx.reference}</span></p>
                </div>
                <Badge variant="outline">{retryAttempts.length} tentative{retryAttempts.length > 1 ? "s" : ""}</Badge>
              </div>
              <div className="space-y-2">
                {retryAttempts.map((attempt, index) => (
                  <div key={`${attempt.reference}-${index}`} className="rounded-xl border bg-muted/20 p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold">Tentative {index + 1}</span>
                          <StatusBadge status={attempt.status} />
                          <span className="text-xs text-muted-foreground">{attempt.provider}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="break-all font-mono text-xs">{attempt.reference}</span>
                          <CopyButton text={attempt.reference} label="Copier la référence de tentative" />
                        </div>
                      </div>
                      <div className="text-left text-xs text-muted-foreground sm:text-right">
                        <p>Soumise · {fmtDate(attempt.submittedAt)}</p>
                        {attempt.completedAt && <p className="mt-1">Terminée · {fmtDate(attempt.completedAt)}</p>}
                      </div>
                    </div>
                    {attempt.providerReference && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 border-t pt-2 text-xs">
                        <span className="text-muted-foreground">Référence fournisseur</span>
                        <span className="break-all font-mono">{attempt.providerReference}</span>
                        <CopyButton text={attempt.providerReference} label="Copier la référence fournisseur" />
                      </div>
                    )}
                    {(attempt.errorCode || attempt.errorMessage) && (
                      <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs text-rose-800">
                        {attempt.errorCode && <span className="mr-2 font-mono font-semibold">{attempt.errorCode}</span>}
                        {attempt.errorMessage && <span>{attempt.errorMessage}</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {tx.country && country && (
            <Row label="Pays">
              <span className="flex items-center justify-end gap-1.5">
                <span>{country.flag}</span>
                <span>{country.name}</span>
              </span>
            </Row>
          )}

          {tx.operator && (
            <Row label="Opérateur">
              <span className="inline-flex items-center gap-2">
                <OperatorLogo operator={tx.operator} size="sm" decorative />
                <span>{OPERATOR_LABELS[tx.operator] ?? tx.operator}</span>
              </span>
            </Row>
          )}

          {tx.phone && (
            <Row label="Téléphone">
              <div className="flex items-center justify-end gap-1.5">
                <span className="font-mono">{tx.phone}</span>
                <CopyButton text={tx.phone} />
              </div>
            </Row>
          )}

          <Row label="Devise">{tx.currency}</Row>
          <Row label="Date création">{fmtDate(tx.createdAt)}</Row>
          <Row label="Dernière MAJ">{fmtDate(tx.updatedAt)}</Row>
        </div>

        {/* User info */}
        <div className="bg-card border rounded-2xl p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Utilisateur</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="break-words font-semibold">{tx.userName || tx.userEmail}</p>
              <p className="break-all text-sm text-muted-foreground">{tx.userEmail}</p>
              <p className="text-xs text-muted-foreground">ID du compte · {tx.userAccountNumber}</p>
            </div>
            <Link href={`/admin/users/${tx.userId}`} className="w-full shrink-0 sm:w-auto">
              <Button size="sm" variant="outline" className="w-full justify-center gap-1.5 sm:w-auto">
                <ExternalLink className="h-3.5 w-3.5" /> Voir le profil
              </Button>
            </Link>
          </div>
        </div>

        {/* Admin actions */}
        {canManage && (
          <div className="bg-card border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <ShieldAlert className="h-4 w-4 text-muted-foreground" />
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Actions admin</p>
            </div>
            <p className="text-xs text-muted-foreground mb-4">
              Vous pouvez forcer le statut manuellement. Les ajustements de wallet sont appliqués automatiquement selon la transition.
            </p>
            <div className="flex flex-wrap gap-2">
              {availableActions.map((action) => {
                const cfg = ACTION_CONFIG[action];
                return (
                  <Button
                    key={action}
                    size="sm"
                    variant="outline"
                    className={`gap-1.5 border-0 ${cfg.btnClass}`}
                    onClick={() => setDialog({ type: action })}
                  >
                    {cfg.icon}
                    {cfg.label}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        {/* Metadata */}
        {tx.metadata != null && (
          <CollapsibleJsonSection
            title="Métadonnées"
            data={tx.metadata}
            emptyMessage="Aucune métadonnée enregistrée."
          />
        )}

        {hasProvider && (
          <CollapsibleJsonSection
            title="Réponse fournisseur"
            data={providerResponse}
            emptyMessage="Aucune réponse fournisseur ni identifiant de transaction n’est enregistré."
          />
        )}
      </div>
    </>
  );
}
