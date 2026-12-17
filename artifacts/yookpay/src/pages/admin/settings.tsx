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

interface TelegramStatus {
  tokenConfigured: boolean;
  connected: boolean;
  linkedToCurrentAdmin: boolean;
  canPair: boolean;
  botUsername: string | null;
  linkedAdminName: string | null;
  telegramUsername: string | null;
  connectedAt: string | null;
  message: string;
}

interface TelegramPairing {
  botUsername: string;
  pairingUrl: string;
  expiresAt: string;
}

export default function AdminSettings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [pairing, setPairing] = useState<TelegramPairing | null>(null);
  const { data, isLoading, isError, refetch } = useQuery<MaintenanceStatus>({
    queryKey: ["admin-maintenance"],
    queryFn: () => customFetch<MaintenanceStatus>("/api/admin/maintenance"),
  });
  const {
    data: telegramStatus,
    isLoading: telegramLoading,
    isError: telegramError,
    refetch: refetchTelegram,
  } = useQuery<TelegramStatus>({
    queryKey: ["admin-telegram-status"],
    queryFn: () => customFetch<TelegramStatus>("/api/admin/telegram/status"),
    refetchInterval: pairing ? 3000 : false,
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

  const pairTelegramMutation = useMutation({
    mutationFn: () =>
      customFetch<TelegramPairing>("/api/admin/telegram/pair", {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: async (result) => {
      setPairing(result);
      await queryClient.invalidateQueries({ queryKey: ["admin-telegram-status"] });
      toast({
        title: "Lien Telegram prêt",
        description: "Ouvre le lien avant son expiration pour connecter ton bot.",
      });
    },
    onError: (error) => {
      toast({
        title: "Connexion Telegram impossible",
        description: error instanceof Error ? error.message : "Réessaie depuis le portail publié.",
        variant: "destructive",
      });
    },
  });

  const unlinkTelegramMutation = useMutation({
    mutationFn: () =>
      customFetch<{ connected: false }>("/api/admin/telegram/pair", {
        method: "DELETE",
      }),
    onSuccess: async () => {
      setPairing(null);
      setUnlinkOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["admin-telegram-status"] });
      toast({ title: "Bot Telegram déconnecté" });
    },
    onError: (error) => {
      toast({
        title: "Déconnexion impossible",
        description: error instanceof Error ? error.message : "Réessaie.",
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
              className="min-h-10 w-full whitespace-nowrap px-3 py-2 text-sm"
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

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Bot Telegram</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {telegramError ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p className="font-medium">Impossible de charger l’état du bot.</p>
              <Button
                className="mt-3"
                variant="outline"
                size="sm"
                onClick={() => refetchTelegram()}
                data-testid="button-retry-telegram"
              >
                Réessayer
              </Button>
            </div>
          ) : (
            <>
              <div className="rounded-xl border p-4 text-sm">
                <p className="font-medium">
                  {telegramLoading
                    ? "Chargement de l’état Telegram…"
                    : telegramStatus?.linkedToCurrentAdmin
                      ? telegramStatus.telegramUsername
                        ? `Connecté comme @${telegramStatus.telegramUsername}`
                        : "Bot connecté à votre compte administrateur."
                      : telegramStatus?.connected
                        ? "Un autre compte administrateur est déjà lié."
                        : "Aucun compte Telegram n’est encore lié."}
                </p>
                {telegramStatus?.message ? (
                  <p className="mt-1 text-muted-foreground">{telegramStatus.message}</p>
                ) : null}
                {telegramStatus?.connectedAt && telegramStatus.linkedToCurrentAdmin ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Connecté le {new Date(telegramStatus.connectedAt).toLocaleString("fr-FR")}
                  </p>
                ) : null}
              </div>

              {pairing && !telegramStatus?.linkedToCurrentAdmin ? (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
                  <p className="font-medium">Étape suivante : ouvre le bot et appuie sur Démarrer.</p>
                  <p className="mt-1 text-muted-foreground">
                    Le lien expire à {new Date(pairing.expiresAt).toLocaleTimeString("fr-FR")}.
                  </p>
                  <Button asChild className="mt-3 w-full sm:w-auto">
                    <a href={pairing.pairingUrl} target="_blank" rel="noreferrer">
                      Ouvrir @{pairing.botUsername} dans Telegram
                    </a>
                  </Button>
                </div>
              ) : null}

              <div className="flex flex-col gap-2 sm:flex-row">
                {!telegramStatus?.connected || telegramStatus.linkedToCurrentAdmin ? (
                  <Button
                    className="min-h-10"
                    disabled={
                      telegramLoading ||
                      !telegramStatus?.canPair ||
                      pairTelegramMutation.isPending
                    }
                    aria-busy={pairTelegramMutation.isPending}
                    data-testid="button-pair-telegram"
                    onClick={() => pairTelegramMutation.mutate()}
                  >
                    {pairTelegramMutation.isPending ? "Préparation…" : "Connecter ou renouveler le lien"}
                  </Button>
                ) : null}
                {telegramStatus?.linkedToCurrentAdmin ? (
                  <Button
                    className="min-h-10"
                    variant="outline"
                    data-testid="button-unlink-telegram"
                    onClick={() => setUnlinkOpen(true)}
                  >
                    Déconnecter le bot
                  </Button>
                ) : null}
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

      <AlertDialog open={unlinkOpen} onOpenChange={setUnlinkOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Déconnecter le bot Telegram ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les notifications YookPay ne seront plus envoyées dans Telegram et le menu admin sera désactivé pour ce compte.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={unlinkTelegramMutation.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={unlinkTelegramMutation.isPending}
              onClick={() => unlinkTelegramMutation.mutate()}
            >
              {unlinkTelegramMutation.isPending ? "Déconnexion…" : "Déconnecter"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}
