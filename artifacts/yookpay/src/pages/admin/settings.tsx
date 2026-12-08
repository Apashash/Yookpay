import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 sm:px-0">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Paramètres</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Mode maintenance</CardTitle>
        </CardHeader>
        <CardContent>
          {isError ? (
            <div className="min-w-0 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p className="font-medium">Impossible de charger ce réglage.</p>
              <Button
                className="mt-3"
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                data-testid="button-retry-maintenance"
              >
                Réessayer
              </Button>
            </div>
          ) : (
            <Button
              className="h-auto min-h-12 w-full whitespace-normal px-4 py-3 text-center leading-snug"
              variant={enabled ? "destructive" : "default"}
              disabled={isLoading || mutation.isPending}
              aria-busy={mutation.isPending}
              data-testid="button-maintenance-toggle"
              onClick={() => {
                if (enabled) mutation.mutate(false);
                else setConfirmOpen(true);
              }}
            >
              {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" />}
              {enabled ? "Désactiver le mode maintenance" : "Activer le mode maintenance"}
            </Button>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activer la maintenance ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les utilisateurs non administrateurs seront déconnectés et bloqués jusqu’à la désactivation du mode maintenance.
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
