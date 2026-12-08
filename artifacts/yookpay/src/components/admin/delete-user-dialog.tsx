import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { customFetch } from "@workspace/api-client-react";
import { Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogTrigger, AlertDialogContent,
  AlertDialogHeader, AlertDialogTitle, AlertDialogDescription,
  AlertDialogFooter, AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

export function DeleteUserDialog({ userId, email }: { userId: number; email: string }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const { toast } = useToast();
  const deletion = useMutation({
    mutationFn: (confirmEmail: string) => customFetch(`/api/admin/users/${userId}`, {
      method: "DELETE",
      body: JSON.stringify({ confirmEmail }),
    }),
    onSuccess: () => {
      setOpen(false);
      qc.removeQueries({ queryKey: ["admin-user", userId] });
      for (const key of ["admin-users", "admin-stats", "admin-kyc", "admin-transactions", "admin-exchanges"]) {
        void qc.invalidateQueries({ queryKey: [key] });
      }
      toast({ title: "Compte supprimé définitivement" });
      navigate("/admin/users");
    },
  });
  const error = deletion.error as { data?: { message?: string }; message?: string } | null;
  const errorMessage = error?.data?.message ?? error?.message ?? "La suppression a échoué.";

  return (
    <AlertDialog open={open} onOpenChange={(value) => {
      if (deletion.isPending) return;
      setOpen(value);
      setConfirmation("");
      deletion.reset();
    }}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="h-auto min-h-9 w-full gap-2 py-2 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive" data-testid="button-delete-user">
          <Trash2 className="h-4 w-4 shrink-0" />
          <span className="whitespace-nowrap">Supprimer le compte</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form onSubmit={(event) => {
          event.preventDefault();
          if (confirmation.trim().toLowerCase() === email.toLowerCase() && !deletion.isPending) {
            deletion.mutate(confirmation.trim());
          }
        }} className="space-y-4">
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer définitivement ce compte ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le compte {email}, ses portefeuilles et soldes, transactions, documents KYC/KYB,
              signatures, clés API et liens de paiement seront effacés. Cette action est irréversible.
              Une transaction en cours doit d’abord être résolue.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <label htmlFor="delete-user-email" className="text-sm font-medium">
              Recopiez l’adresse e-mail du compte pour confirmer
            </label>
            <Input id="delete-user-email" type="email" autoComplete="off" value={confirmation}
              disabled={deletion.isPending} onChange={(event) => setConfirmation(event.target.value)}
              placeholder={email} data-testid="input-delete-user-email" />
          </div>
          {deletion.isError && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletion.isPending}>Annuler</AlertDialogCancel>
            <Button type="submit" variant="destructive" data-testid="button-confirm-delete-user"
              disabled={deletion.isPending || confirmation.trim().toLowerCase() !== email.toLowerCase()}>
              {deletion.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Supprimer définitivement
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
