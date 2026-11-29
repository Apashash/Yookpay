import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { customFetch } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowRightLeft,
  Bell,
  Check,
  CheckCheck,
  ChevronRight,
  CircleAlert,
  Clock3,
  Info,
  Link2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
  UserPlus,
} from "lucide-react";

type NotificationType = "DEPOSIT" | "WITHDRAWAL" | "PAYMENT_LINK" | "EXCHANGE" | "SYSTEM" | "KYC" | "USER_REGISTERED";
interface NotificationItem {
  id: number;
  type: NotificationType;
  title: string;
  body: string;
  transactionId: number | null;
  readAt: string | null;
  createdAt: string;
  unread: boolean;
}
interface NotificationsResponse {
  notifications: NotificationItem[];
  unreadCount: number;
}

type Filter = "ALL" | "UNREAD";

const VISUALS: Record<NotificationType, { Icon: typeof Bell; label: string; icon: string; tag: string }> = {
  DEPOSIT: { Icon: ArrowDownToLine, label: "Dépôt", icon: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", tag: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/70" },
  WITHDRAWAL: { Icon: ArrowUpFromLine, label: "Retrait", icon: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300", tag: "text-orange-700 bg-orange-50 dark:text-orange-300 dark:bg-orange-950/70" },
  PAYMENT_LINK: { Icon: Link2, label: "Lien de paiement", icon: "bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300", tag: "text-lime-800 bg-lime-50 dark:text-lime-300 dark:bg-lime-950/70" },
  EXCHANGE: { Icon: ArrowRightLeft, label: "Échange", icon: "bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300", tag: "text-lime-800 bg-lime-50 dark:text-lime-300 dark:bg-lime-950/70" },
  SYSTEM: { Icon: Info, label: "Mise à jour du compte", icon: "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-200", tag: "text-stone-700 bg-stone-100 dark:text-stone-300 dark:bg-stone-800" },
  KYC: { Icon: ShieldCheck, label: "Vérification", icon: "bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300", tag: "text-lime-800 bg-lime-50 dark:text-lime-300 dark:bg-lime-950/70" },
  USER_REGISTERED: { Icon: UserPlus, label: "Nouvel utilisateur", icon: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300", tag: "text-sky-700 bg-sky-50 dark:text-sky-300 dark:bg-sky-950/70" },
};

function formatRelative(value: string) {
  const date = new Date(value);
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (!Number.isFinite(seconds)) return "";
  if (seconds < 60) return "À l’instant";
  if (seconds < 3600) return `Il y a ${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `Il y a ${Math.floor(seconds / 3600)} h`;
  if (seconds < 7 * 86400) return `Il y a ${Math.floor(seconds / 86400)} j`;
  return date.toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", { month: "short", day: "numeric", year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined });
}

function dateBucket(value: string) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Aujourd’hui";
  if (date.toDateString() === yesterday.toDateString()) return "Hier";
  return date.toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", { weekday: "long", month: "long", day: "numeric" });
}

export function NotificationsPage({ isAdmin }: { isAdmin: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [filter, setFilter] = useState<Filter>("ALL");
  const [clearOpen, setClearOpen] = useState(false);
  const userId = user?.id;
  const queryKey = ["notifications", userId] as const;

  const query = useQuery<NotificationsResponse>({
    queryKey,
    queryFn: () => customFetch<NotificationsResponse>("/api/notifications"),
    enabled: userId != null,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const markRead = useMutation({
    mutationFn: (id: number) => customFetch<{ ok: true }>(`/api/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: refresh,
    onError: () => toast({ variant: "destructive", title: "Impossible de marquer la notification comme lue." }),
  });
  const markAllRead = useMutation({
    mutationFn: () => customFetch<{ ok: true }>("/api/notifications/read-all", { method: "PATCH" }),
    onSuccess: refresh,
    onError: () => toast({ variant: "destructive", title: "Impossible de mettre les notifications à jour." }),
  });
  const deleteOne = useMutation({
    mutationFn: (id: number) => customFetch<{ ok: true }>(`/api/notifications/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
    onError: () => toast({ variant: "destructive", title: "Impossible de supprimer cette notification." }),
  });
  const deleteAll = useMutation({
    mutationFn: () => customFetch<{ ok: true }>("/api/notifications", { method: "DELETE" }),
    onSuccess: () => { setClearOpen(false); return refresh(); },
    onError: () => toast({ variant: "destructive", title: "Impossible de vider la boîte de réception." }),
  });

  const notifications = query.data?.notifications ?? [];
  const unreadCount = query.data?.unreadCount ?? 0;
  const visible = useMemo(
    () => filter === "UNREAD" ? notifications.filter((item) => item.unread) : notifications,
    [filter, notifications],
  );
  const grouped = useMemo(() => {
    const buckets = new Map<string, NotificationItem[]>();
    for (const item of visible) {
      const label = dateBucket(item.createdAt);
      buckets.set(label, [...(buckets.get(label) ?? []), item]);
    }
    return Array.from(buckets.entries());
  }, [visible]);

  const openNotification = (item: NotificationItem) => {
    if (item.unread) markRead.mutate(item.id);
    if (isAdmin) {
      if (item.type === "KYC") navigate("/admin/kyc");
      else if (item.type === "USER_REGISTERED") navigate("/admin/users");
      else if (["WITHDRAWAL", "DEPOSIT", "EXCHANGE"].includes(item.type) && item.transactionId != null) navigate(`/admin/transactions/${item.transactionId}`);
      return;
    }
    if (item.transactionId != null) navigate("/transactions");
    else if (item.type === "KYC") navigate("/kyc");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10" data-testid="notifications-page">
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card px-5 py-6 sm:px-7 sm:py-7">
        <div className="pointer-events-none absolute -right-8 -top-14 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <Bell className="h-5 w-5 fill-current" />
            </div>
            <div>
              <div className="mb-1 flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Boîte de réception YookPay</span>
                {isAdmin && <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground">ÉQUIPE</span>}
              </div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-[30px]">Notifications</h1>
              {isAdmin && (
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  Suivez les inscriptions, dépôts, retraits, échanges et vérifications.
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 self-start rounded-xl border border-border/80 bg-background/80 px-3.5 py-2.5 sm:self-auto">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/25 text-primary-ink"><CircleAlert className="h-4 w-4" /></span>
            <div>
              <p className="text-lg font-semibold leading-none tabular-nums" data-testid="text-unread-count">{unreadCount}</p>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Non lues</p>
            </div>
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border bg-card" aria-label="Liste des notifications">
        <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-1 rounded-xl bg-muted p-1" role="tablist" aria-label="Filtrer les notifications">
            {([ ["ALL", "Toutes"], ["UNREAD", "Non lues"] ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                onClick={() => setFilter(value)}
                data-testid={`tab-notifications-${value.toLowerCase()}`}
                className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${filter === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                {label}{value === "UNREAD" && unreadCount > 0 && <span className="rounded-full bg-primary/30 px-1.5 py-0.5 text-[10px] tabular-nums text-primary-ink">{unreadCount}</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" className="h-9 gap-2 text-xs" onClick={() => query.refetch()} disabled={query.isFetching} data-testid="button-refresh-notifications">
              <RefreshCw className={`h-3.5 w-3.5 ${query.isFetching ? "animate-spin" : ""}`} />Actualiser
            </Button>
            <Button variant="outline" size="sm" className="h-9 gap-2 text-xs" onClick={() => markAllRead.mutate()} disabled={!unreadCount || markAllRead.isPending} data-testid="button-mark-all-read">
              <CheckCheck className="h-3.5 w-3.5" />{markAllRead.isPending ? "Marquage…" : "Tout marquer comme lu"}
            </Button>
            <Button variant="ghost" size="sm" className="h-9 gap-2 text-xs text-muted-foreground hover:text-destructive" onClick={() => setClearOpen(true)} disabled={!notifications.length || deleteAll.isPending} data-testid="button-clear-notifications">
              <Trash2 className="h-3.5 w-3.5" />Vider la boîte
            </Button>
          </div>
        </div>

        {query.isLoading ? (
          <div className="space-y-0 divide-y divide-border/70" data-testid="notifications-loading" aria-label="Chargement des notifications">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex gap-4 px-5 py-5 sm:px-6">
                <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-3 w-4/5" /><Skeleton className="h-3 w-20" /></div>
              </div>
            ))}
          </div>
        ) : query.isError ? (
          <div className="flex flex-col items-center px-5 py-16 text-center" data-testid="notifications-error">
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive"><CircleAlert className="h-5 w-5" /></span>
            <h2 className="font-semibold">Impossible de charger vos notifications</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">Vérifiez votre connexion et réessayez. Vos alertes s’afficheront dès que le service sera disponible.</p>
            <Button variant="outline" size="sm" className="mt-5 gap-2" onClick={() => query.refetch()} data-testid="button-retry-notifications"><RefreshCw className="h-3.5 w-3.5" />Réessayer</Button>
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-16 text-center" data-testid="notifications-empty">
            <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-[22px] border border-border bg-muted text-muted-foreground">
              {filter === "UNREAD" ? <CheckCheck className="h-7 w-7" /> : <Wallet className="h-7 w-7" />}
              <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground"><Check className="h-3 w-3" /></span>
            </div>
            <h2 className="font-semibold">{filter === "UNREAD" ? "Vous êtes à jour" : "Votre boîte est vide"}</h2>
            {filter === "UNREAD" && (
              <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">
                Aucune alerte non lue. Les nouvelles activités apparaîtront ici.
              </p>
            )}
            {filter === "UNREAD" && notifications.length > 0 && <Button variant="outline" size="sm" className="mt-5" onClick={() => setFilter("ALL")} data-testid="button-view-all-notifications">Voir toute l’activité</Button>}
          </div>
        ) : (
          <div className="px-4 pb-5 sm:px-6" data-testid="notifications-list">
            {grouped.map(([label, items]) => (
              <div key={label}>
                <div className="flex items-center gap-3 pb-2 pt-5 first:pt-5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.17em] text-muted-foreground">{label}</span>
                  <span className="h-px flex-1 bg-border/70" />
                  <span className="text-[10px] tabular-nums text-muted-foreground/70">{items.length}</span>
                </div>
                <div className="overflow-hidden rounded-xl border border-border/80 divide-y divide-border/70">
                  {items.map((item) => {
                    const visual = VISUALS[item.type] ?? VISUALS.SYSTEM;
                    const Icon = visual.Icon;
                    const canNavigate = isAdmin
                      ? item.type === "KYC" || item.type === "USER_REGISTERED" || (["WITHDRAWAL", "DEPOSIT", "EXCHANGE"].includes(item.type) && item.transactionId != null)
                      : item.transactionId != null || item.type === "KYC";
                    return (
                      <div key={item.id} className={`group relative flex items-start gap-3 px-3 py-4 transition-colors sm:gap-4 sm:px-4 ${item.unread ? "bg-primary/[0.055] dark:bg-primary/[0.07]" : "bg-card hover:bg-muted/35"}`} data-testid={`notification-row-${item.id}`}>
                        {item.unread && <span className="absolute inset-y-0 left-0 w-[3px] bg-primary" aria-label="Non lue" />}
                        <button type="button" onClick={() => openNotification(item)} className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:gap-4" data-testid={`button-open-notification-${item.id}`} aria-label={`${item.unread ? "Ouvrir la notification non lue" : "Ouvrir la notification"} : ${item.title}`}>
                          <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${visual.icon}`}><Icon className="h-[18px] w-[18px] fill-current" strokeWidth={1.9} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className={`text-sm leading-snug ${item.unread ? "font-semibold text-foreground" : "font-medium text-foreground/90"}`} data-testid={`text-notification-title-${item.id}`}>{item.title}</span>
                              {item.unread && <span className="h-1.5 w-1.5 rounded-full bg-lime-600 dark:bg-lime-400" aria-label="Non lue" />}
                            </span>
                            <span className="mt-1 block text-[13px] leading-[1.55] text-muted-foreground">{item.body}</span>
                            <span className="mt-2.5 flex flex-wrap items-center gap-2">
                              <span className={`inline-flex items-center rounded-md px-2 py-1 text-[10px] font-semibold ${visual.tag}`}><Icon className="mr-1 h-3 w-3 fill-current" />{visual.label}</span>
                              <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground/80"><Clock3 className="h-3 w-3" />{formatRelative(item.createdAt)}</span>
                              {canNavigate && <span className="hidden items-center gap-1 text-[10px] font-semibold text-primary-ink sm:inline-flex">{isAdmin ? "Examiner" : "Voir les détails"}<ChevronRight className="h-3 w-3" /></span>}
                            </span>
                          </span>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          {item.unread && (
                            <button type="button" onClick={() => markRead.mutate(item.id)} disabled={markRead.isPending} className="hidden h-8 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex" aria-label={`Marquer « ${item.title} » comme lue`} data-testid={`button-mark-read-${item.id}`}>
                              <Check className="h-3.5 w-3.5" /><span className="hidden lg:inline">Marquer comme lue</span>
                            </button>
                          )}
                          <button type="button" onClick={() => deleteOne.mutate(item.id)} disabled={deleteOne.isPending} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Supprimer « ${item.title} »`} data-testid={`button-delete-notification-${item.id}`}>
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <p className="pt-4 text-center text-[11px] text-muted-foreground/70" data-testid="text-notification-count">{visible.length} notification{visible.length > 1 ? "s" : ""} affichée{visible.length > 1 ? "s" : ""}</p>
          </div>
        )}
      </section>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent data-testid="dialog-clear-notifications">
          <AlertDialogHeader>
            <div className="mx-auto mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-destructive/10 text-destructive sm:mx-0"><Trash2 className="h-5 w-5" /></div>
            <AlertDialogTitle>Vider votre boîte de réception ?</AlertDialogTitle>
            <AlertDialogDescription>Cette action supprimera définitivement {notifications.length} notification{notifications.length > 1 ? "s" : ""}. Elle est irréversible.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row [&>*]:w-full [&>*]:flex-none sm:[&>*]:w-auto">
            <AlertDialogCancel className="whitespace-normal px-3 leading-tight sm:whitespace-nowrap sm:px-6" data-testid="button-cancel-clear-notifications">Conserver les notifications</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); deleteAll.mutate(); }} disabled={deleteAll.isPending} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 whitespace-normal px-3 leading-tight sm:whitespace-nowrap sm:px-6" data-testid="button-confirm-clear-notifications">
              {deleteAll.isPending ? "Suppression…" : "Vider la boîte"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
