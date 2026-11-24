import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { AlertTriangle, CheckCircle2, Loader2, Settings2, ShieldAlert } from "lucide-react";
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

export default function AdminSettings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery<MaintenanceStatus>({
    queryKey: ["admin-maintenance"],
    queryFn: () => customFetch<MaintenanceStatus>("/api/admin/maintenance"),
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
    </div>
  );
}
