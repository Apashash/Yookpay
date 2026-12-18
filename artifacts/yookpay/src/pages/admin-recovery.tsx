import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { customFetch } from "@workspace/api-client-react";
import { ThemeControls } from "@/components/theme-toggle";
import { useLocation } from "wouter";
import { ShieldCheck, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const recoverySchema = z.object({
  secret: z.string().min(32, "La clé doit contenir au moins 32 caractères.").max(256),
  confirm: z.boolean().refine((checked) => checked, "Confirmez que vous comprenez les droits accordés."),
});

type RecoveryValues = z.infer<typeof recoverySchema>;

export default function AdminRecovery() {
  const { logout } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const form = useForm<RecoveryValues>({
    resolver: zodResolver(recoverySchema),
    defaultValues: { secret: "", confirm: false },
  });

  const onSubmit = async (values: RecoveryValues) => {
    try {
      await customFetch("/api/auth/bootstrap-admin", {
        method: "POST",
        body: JSON.stringify({ secret: values.secret }),
      });
      await logout({ serverAlreadyRevoked: true });
      toast({
        title: "Accès administrateur activé",
        description: "Reconnectez-vous pour configurer la validation en deux étapes.",
      });
      setLocation("/login");
    } catch (err: unknown) {
      const raw = (err as { message?: string })?.message ?? "Une erreur s'est produite.";
      const message = raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "");
      toast({ variant: "destructive", title: "Récupération impossible", description: message });
    }
  };

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center px-4 py-10">
      <ThemeControls className="fixed right-4 top-4 z-50" />
      <Card className="w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle>Récupération administrateur</CardTitle>
          <CardDescription>
            Connectez-vous avec le compte autorisé et saisissez la clé de récupération configurée sur le serveur.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-5 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-muted-foreground">
            Cette action accorde tous les droits administrateur à ce compte. Elle est limitée à une seule utilisation et n’est disponible que si aucun administrateur n’existe.
          </div>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="secret"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Clé de récupération</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        autoComplete="off"
                        data-testid="input-admin-recovery-secret"
                        placeholder="Clé enregistrée dans Replit Secrets"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="confirm"
                render={({ field }) => (
                  <FormItem className="flex items-start gap-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked === true)}
                        data-testid="checkbox-confirm-admin-recovery"
                      />
                    </FormControl>
                    <div className="space-y-1">
                      <FormLabel className="font-normal">
                        Je confirme que ce compte doit recevoir tous les droits administrateur.
                      </FormLabel>
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                className="w-full"
                disabled={form.formState.isSubmitting}
                data-testid="button-submit-admin-recovery"
              >
                {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                Activer l’accès administrateur
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </main>
  );
}
