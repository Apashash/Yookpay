import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { AlertTriangle, CheckCircle2, Database, Loader2, Settings2, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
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

interface MaintenanceStatus {
  enabled: boolean;
}

interface HostingerMigrationReport {
  migrated: true;
  totalRows: number;
  tableCounts: Record<string, number>;
}

interface HostingerRefreshReport {
  refreshed: true;
  totalRows: number;
  tableCounts: Record<string, number>;
}

function getHostingerMigrationErrorMessage(error: unknown, operation: "copie" | "synchronisation" = "copie"): string {
  const action = operation === "copie" ? "La copie" : "La synchronisation";
  if (!error || typeof error !== "object") {
    return `${action} a échoué. PostgreSQL reste actif et aucune bascule n’a été faite.`;
  }

  const status = "status" in error && typeof error.status === "number" ? error.status : undefined;
  if (status === 401 || status === 403) {
    return "Connectez-vous avec un compte administrateur sur l’application publiée, puis réessayez.";
  }

  const data = "data" in error ? error.data : undefined;
  if (data && typeof data === "object" && "message" in data && typeof data.message === "string") {
    return data.message;
  }
  if (status === 404) {
    return `Cette version publiée ne reconnaît pas encore l’action de ${operation}. Actualisez la page et réessayez.`;
  }

  return `${action} a échoué. PostgreSQL reste actif et aucune bascule n’a été faite.`;
}

export default function AdminSettings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [migrationConfirmOpen, setMigrationConfirmOpen] = useState(false);
  const [refreshConfirmOpen, setRefreshConfirmOpen] = useState(false);
  const [migrationReport, setMigrationReport] = useState<HostingerMigrationReport | null>(null);
  const [refreshReport, setRefreshReport] = useState<HostingerRefreshReport | null>(null);
  const { data, isLoading, isError, refetch } = useQuery<MaintenanceStatus>({
    queryKey: ["admin-maintenance"],
    queryFn: () => customFetch<MaintenanceStatus>("/api/admin/maintenance"),
  });

  const migrationMutation = useMutation<HostingerMigrationReport>({
    mutationFn: () =>
      customFetch<HostingerMigrationReport>("/api/admin/database/hostinger/migrate", {
        method: "POST",
        body: JSON.stringify({ confirmation: "COPY_PRODUCTION_TO_HOSTINGER" }),
      }),
    onSuccess: (report) => {
      setMigrationReport(report);
      toast({
        title: "Copie terminée",
        description: `${report.totalRows} lignes copiées dans ${Object.keys(report.tableCounts).length} tables. YookPay reste sur PostgreSQL.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Copie non effectuée",
        description: getHostingerMigrationErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  const refreshMutation = useMutation<HostingerRefreshReport>({
    mutationFn: () =>
      customFetch<HostingerRefreshReport>("/api/admin/database/hostinger/refresh", {
        method: "POST",
        body: JSON.stringify({ confirmation: "REPLACE_HOSTINGER_FROM_PRODUCTION" }),
      }),
    onSuccess: (report) => {
      setRefreshReport(report);
      toast({
        title: "Synchronisation terminée",
        description: `${report.totalRows} lignes actualisées dans ${Object.keys(report.tableCounts).length} tables. YookPay reste sur PostgreSQL.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Synchronisation non effectuée",
        description: getHostingerMigrationErrorMessage(error, "synchronisation"),
        variant: "destructive",
      });
    },
  });

  const mutation = useMutation({
    mutationFn: (enabled: boolean) =>
      customFetch<MaintenanceStatus>("/api/admin/maintenance", {
        method: "PUT",
        body: JSON.stringify({ enabled }),
      }),
    onSuccess: async ({ enabled }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-maintenance"] }),
        queryClient.invalidateQueries({ queryKey: ["maintenance-status"] }),
      ]);
      toast({
        title: enabled ? "Maintenance activée" : "Maintenance désactivée",
        description: enabled
          ? "Les comptes non administrateurs sont maintenant bloqués."
          : "Les utilisateurs peuvent de nouveau accéder à YookPay.",
      });
    },
    onError: () => {
      toast({
        title: "Enregistrement impossible",
        description: "Le réglage n’a pas été modifié. Réessayez.",
        variant: "destructive",
      });
    },
  });

  const enabled = data?.enabled ?? false;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Paramètres</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Contrôlez l’accès des utilisateurs pendant une intervention sur la plateforme.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Settings2 className="h-5 w-5 text-primary" />
            Mode maintenance
          </CardTitle>
          <CardDescription>
            Les administrateurs gardent l’accès au panneau pour gérer la plateforme et désactiver la maintenance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {isError ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p className="font-medium">Impossible de charger ce réglage.</p>
              <Button className="mt-3" variant="outline" size="sm" onClick={() => refetch()}>
                Réessayer
              </Button>
            </div>
          ) : (
            <>
              <div
                className={`flex items-center justify-between gap-4 rounded-xl border p-4 ${
                  enabled
                    ? "border-amber-300 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30"
                    : "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20"
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="mt-0.5">
                    {enabled ? (
                      <AlertTriangle className="h-5 w-5 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    )}
                  </div>
                  <div>
                    <p className="font-semibold">
                      {enabled ? "Maintenance active" : "Plateforme accessible"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {enabled
                        ? "Les comptes non administrateurs sont déconnectés et leurs requêtes sont refusées."
                        : "Les utilisateurs peuvent se connecter et utiliser leur compte."}
                    </p>
                  </div>
                </div>
                <Badge variant={enabled ? "destructive" : "secondary"}>
                  {enabled ? "Active" : "Inactive"}
                </Badge>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
                <div>
                  <p className="font-medium">Activer le mode maintenance</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    L’accès des comptes non administrateurs sera suspendu sur l’application et l’API.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                  <Switch
                    checked={enabled}
                    disabled={isLoading || mutation.isPending || isError}
                    aria-label="Activer ou désactiver le mode maintenance"
                    onCheckedChange={(nextEnabled) => {
                      if (nextEnabled) setConfirmOpen(true);
                      else mutation.mutate(false);
                    }}
                  />
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p>
                  Les opérations déjà envoyées aux fournisseurs pourront encore recevoir leurs notifications de statut.
                  L’activation ne bloque pas les webhooks nécessaires au règlement des transactions.
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Database className="h-5 w-5 text-primary" />
            Copie initiale vers Hostinger
          </CardTitle>
          <CardDescription>
            Transférez les données de production PostgreSQL vers la base MySQL Hostinger avant la bascule.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            Cette copie inclut les comptes, transactions et documents KYC. Elle ne coupe pas l’accès, ne change pas la base utilisée par YookPay et refuse toute cible Hostinger qui n’est pas vide. En cas d’échec, les insertions sont annulées.
          </div>
          <p className="text-sm text-muted-foreground">
            Lancez cette action depuis l’application publiée, pas depuis l’aperçu Replit.
          </p>
          <Button
            onClick={() => setMigrationConfirmOpen(true)}
            disabled={migrationMutation.isPending || !!migrationReport}
          >
            {migrationMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {migrationReport ? "Copie initiale effectuée" : "Copier les données de production"}
          </Button>
          {migrationReport && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/20">
              <p className="font-semibold text-emerald-900 dark:text-emerald-100">
                {migrationReport.totalRows} lignes vérifiées dans {Object.keys(migrationReport.tableCounts).length} tables.
              </p>
              <p className="mt-1 text-muted-foreground">La base active reste PostgreSQL jusqu’à une bascule séparée.</p>
              <details className="mt-3">
                <summary className="cursor-pointer font-medium">Voir les nombres de lignes par table</summary>
                <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                  {Object.entries(migrationReport.tableCounts).map(([table, count]) => (
                    <li key={table} className="flex justify-between gap-4">
                      <span>{table}</span>
                      <span className="font-mono tabular-nums">{count}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Database className="h-5 w-5 text-primary" />
            Synchronisation finale vers Hostinger
          </CardTitle>
          <CardDescription>
            Actualisez la copie MySQL juste avant une éventuelle bascule, sans changer la base active.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            Cette action remplace toutes les lignes de la copie Hostinger avec un instantané cohérent de PostgreSQL. PostgreSQL reste intact et YookPay ne bascule pas. L’opération exige le mode maintenance et aucune transaction en attente. Si elle échoue, le remplacement est annulé.
          </div>
          <p className="text-sm text-muted-foreground">
            {data?.enabled
              ? "La maintenance est activée. La synchronisation sera refusée s’il reste des transactions en attente."
              : "Activez d’abord le mode maintenance ci-dessus avant de lancer la synchronisation."}
          </p>
          <Button
            variant="outline"
            onClick={() => setRefreshConfirmOpen(true)}
            disabled={refreshMutation.isPending || !!refreshReport || !data?.enabled}
          >
            {refreshMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {refreshReport ? "Synchronisation effectuée" : "Remplacer la copie Hostinger"}
          </Button>
          {refreshReport && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm dark:border-emerald-900 dark:bg-emerald-950/20">
              <p className="font-semibold text-emerald-900 dark:text-emerald-100">
                {refreshReport.totalRows} lignes vérifiées dans {Object.keys(refreshReport.tableCounts).length} tables.
              </p>
              <p className="mt-1 text-muted-foreground">PostgreSQL reste la base active. La bascule est une action séparée.</p>
              <details className="mt-3">
                <summary className="cursor-pointer font-medium">Voir les nombres de lignes par table</summary>
                <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                  {Object.entries(refreshReport.tableCounts).map(([table, count]) => (
                    <li key={table} className="flex justify-between gap-4">
                      <span>{table}</span>
                      <span className="font-mono tabular-nums">{count}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activer la maintenance ?</AlertDialogTitle>
            <AlertDialogDescription>
              Tous les comptes non administrateurs seront immédiatement déconnectés. Leurs accès à l’application et à l’API seront refusés jusqu’à la désactivation de ce mode. Les administrateurs resteront connectés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(true)}
            >
              Activer la maintenance
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={migrationConfirmOpen} onOpenChange={setMigrationConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Copier les données de production ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette opération copie les données actuelles de PostgreSQL vers la base Hostinger vide, y compris les comptes et fichiers KYC. La source PostgreSQL n’est pas supprimée et YookPay ne bascule pas sur MySQL. Démarrez-la uniquement depuis l’application publiée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={migrationMutation.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={migrationMutation.isPending}
              onClick={() => migrationMutation.mutate()}
            >
              {migrationMutation.isPending ? "Copie en cours…" : "Confirmer la copie"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={refreshConfirmOpen} onOpenChange={setRefreshConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remplacer la copie actuelle sur Hostinger ?</AlertDialogTitle>
            <AlertDialogDescription>
              Toutes les lignes MySQL existantes seront supprimées puis recopiées depuis PostgreSQL dans une transaction. PostgreSQL ne sera pas modifié et restera la base active. Cette action est refusée si la maintenance n’est pas activée ou s’il reste des transactions en attente. Vérifiez que vous pouvez remplacer la copie Hostinger avant de continuer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={refreshMutation.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={refreshMutation.isPending}
              onClick={() => refreshMutation.mutate()}
            >
              {refreshMutation.isPending ? "Synchronisation en cours…" : "Confirmer le remplacement"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
