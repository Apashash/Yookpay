import { useEffect, useState, type ElementType, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { COUNTRIES } from "@/lib/countries";
import { customFetch } from "@workspace/api-client-react";
import { formatDate } from "@/lib/format";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  User,
  Hash,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Lock,
  Trash2,
  Eye,
  EyeOff,
  ShieldCheck,
  Copy,
} from "lucide-react";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Requis"),
  newPassword: z.string()
    .min(6, "Minimum 6 caractères")
    .max(72, "Maximum 72 caractères")
    .refine((password) => new TextEncoder().encode(password).length <= 72, "Maximum 72 octets"),
  confirmPassword: z.string().min(1, "Requis"),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: "Les mots de passe ne correspondent pas",
  path: ["confirmPassword"],
});

type PasswordFormValues = z.infer<typeof passwordSchema>;

function ProfileField({
  icon: Icon,
  label,
  value,
  onCopy,
}: {
  icon: ElementType;
  label: string;
  value: string;
  onCopy?: () => void;
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      <div className="mt-0.5 h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-0.5 break-all text-sm font-medium">{value}</p>
        </div>
        {onCopy && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 rounded-md"
            onClick={onCopy}
            aria-label={`Copier ${label.toLowerCase()}`}
            title="Copier l’ID du compte"
            data-testid="button-copy-account-number"
          >
            <Copy className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default function Settings() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew]       = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [securityCodeAction, setSecurityCodeAction] = useState<"changePassword" | "deleteAccount" | null>(null);
  const [securityCode, setSecurityCode] = useState("");
  const [isRequestingCode, setIsRequestingCode] = useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [isSavingWebhookUrl, setIsSavingWebhookUrl] = useState(false);
  const [webhookSecretConfigured, setWebhookSecretConfigured] = useState<boolean | null>(null);
  const [isRotatingWebhookSecret, setIsRotatingWebhookSecret] = useState(false);
  const [rotateWebhookSecretOpen, setRotateWebhookSecretOpen] = useState(false);
  const [newWebhookSecret, setNewWebhookSecret] = useState("");
  const [showNewWebhookSecret, setShowNewWebhookSecret] = useState(false);
  const country = user
    ? COUNTRIES.find((c) => c.code === (user as { country?: string }).country)
    : null;

  useEffect(() => {
    setWebhookUrl((user as { webhookUrl?: string | null } | null)?.webhookUrl ?? "");
  }, [user]);

  useEffect(() => {
    let active = true;
    customFetch<{ configured: boolean }>("/api/auth/webhook-secret")
      .then((result) => {
        if (active) setWebhookSecretConfigured(result.configured);
      })
      .catch(() => {
        if (active) setWebhookSecretConfigured(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const form = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onRequestPasswordChangeCode = async (data: PasswordFormValues) => {
    setIsRequestingCode(true);
    try {
      await customFetch("/api/auth/password/change-code", {
        method: "POST",
        body: JSON.stringify({ currentPassword: data.currentPassword }),
      });
      setSecurityCode("");
      setSecurityCodeAction("changePassword");
      toast({ title: "Code envoyé", description: "Le code de vérification a été envoyé à l’adresse email de votre compte." });
    } catch (err: unknown) {
      const raw = (err as { message?: string })?.message ?? "Une erreur s'est produite.";
      const msg = raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "");
      toast({ variant: "destructive", title: "Échec de l’envoi", description: msg });
    } finally {
      setIsRequestingCode(false);
    }
  };

  const onRequestDeleteCode = async () => {
    if (!deletePassword) return;
    setIsRequestingCode(true);
    try {
      await customFetch("/api/auth/account/delete-code", {
        method: "POST",
        body: JSON.stringify({ password: deletePassword }),
      });
      setDeleteDialogOpen(false);
      setDeletePassword("");
      setSecurityCode("");
      setSecurityCodeAction("deleteAccount");
      toast({ title: "Code envoyé", description: "Le code de vérification a été envoyé à l’adresse email de votre compte." });
    } catch (err: unknown) {
      const raw = (err as { message?: string })?.message ?? "Une erreur s'est produite.";
      const msg = raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "");
      toast({ variant: "destructive", title: "Échec de l’envoi", description: msg });
    } finally {
      setIsRequestingCode(false);
    }
  };

  const onVerifySecurityCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!securityCodeAction || !/^\d{6}$/.test(securityCode)) return;
    setIsVerifyingCode(true);
    try {
      if (securityCodeAction === "changePassword") {
        const values = form.getValues();
        await customFetch("/api/auth/password", {
          method: "PUT",
          body: JSON.stringify({
            currentPassword: values.currentPassword,
            newPassword: values.newPassword,
            verificationCode: securityCode,
          }),
        });
        setSecurityCodeAction(null);
        setSecurityCode("");
        toast({ title: "Mot de passe mis à jour", description: "Votre mot de passe a été modifié avec succès." });
        form.reset();
        await logout({ serverAlreadyRevoked: true });
      } else {
        await customFetch("/api/auth/account", {
          method: "DELETE",
          body: JSON.stringify({ verificationCode: securityCode }),
        });
        setSecurityCodeAction(null);
        setSecurityCode("");
        toast({ title: "Compte supprimé", description: "Votre compte a été supprimé définitivement." });
        await logout({ serverAlreadyRevoked: true });
        setLocation("/login");
      }
    } catch (err: unknown) {
      const raw = (err as { message?: string })?.message ?? "Une erreur s'est produite.";
      const msg = raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "");
      toast({ variant: "destructive", title: "Échec de la vérification", description: msg });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const onSaveWebhookUrl = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSavingWebhookUrl(true);
    try {
      await customFetch("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ webhookUrl }),
      });
      toast({ title: "URL webhook enregistrée" });
    } catch (err: unknown) {
      const raw = (err as { message?: string })?.message ?? "Une erreur s'est produite.";
      const msg = raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "");
      toast({ variant: "destructive", title: "Enregistrement impossible", description: msg });
    } finally {
      setIsSavingWebhookUrl(false);
    }
  };

  const onRotateWebhookSecret = async () => {
    setIsRotatingWebhookSecret(true);
    try {
      const result = await customFetch<{ secret: string }>("/api/auth/webhook-secret/rotate", {
        method: "POST",
        body: "{}",
      });
      setWebhookSecretConfigured(true);
      setNewWebhookSecret(result.secret);
      setShowNewWebhookSecret(false);
      setRotateWebhookSecretOpen(false);
      toast({ title: "Secret webhook renouvelé" });
    } catch (err: unknown) {
      const raw = (err as { message?: string })?.message ?? "Une erreur s'est produite.";
      const msg = raw.replace(/^HTTP\s+\d+[^:]*:\s*/i, "");
      toast({ variant: "destructive", title: "Renouvellement impossible", description: msg });
    } finally {
      setIsRotatingWebhookSecret(false);
    }
  };

  const onCopyWebhookSecret = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(newWebhookSecret);
      toast({ title: "Secret webhook copié" });
    } catch {
      toast({
        title: "Copie impossible",
        description: "Le navigateur n’a pas pu accéder au presse-papiers.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="w-full min-w-0 max-w-2xl mx-auto space-y-6 overflow-x-hidden">

      {/* Avatar + nom */}
      <div className="flex items-center gap-4">
        <div className="h-16 w-16 rounded-full bg-primary/20 flex items-center justify-center text-primary text-2xl font-bold flex-shrink-0">
          {user?.name.charAt(0).toUpperCase()}
        </div>
        <div>
          <h2 className="text-xl font-semibold">{user?.name}</h2>
          <p className="text-sm text-muted-foreground">{user?.email}</p>
        </div>
      </div>

      {/* Informations du profil */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informations du profil</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          <ProfileField
            icon={Hash}
            label="ID du compte"
            value={user?.accountNumber ?? "—"}
            onCopy={user?.accountNumber
              ? async () => {
                  try {
                    if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
                    await navigator.clipboard.writeText(user.accountNumber);
                    toast({ title: "ID du compte copié" });
                  } catch {
                    toast({
                      title: "Copie impossible",
                      description: "Le navigateur n’a pas pu accéder au presse-papiers.",
                      variant: "destructive",
                    });
                  }
                }
              : undefined}
          />
          <ProfileField icon={User}     label="Nom complet"   value={user?.name ?? "—"} />
          <ProfileField icon={Mail}     label="Adresse e-mail" value={user?.email ?? "—"} />
          <ProfileField icon={Phone}    label="Téléphone"      value={(user as { phone?: string })?.phone ?? "—"} />
          {country && (
            <ProfileField
              icon={MapPin}
              label="Pays"
              value={`${country.flag} ${country.name} (${country.currency})`}
            />
          )}
          <ProfileField
            icon={Calendar}
            label="Membre depuis"
            value={user ? formatDate((user as { createdAt?: string | Date }).createdAt ?? new Date()) : "—"}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Webhooks marchands</CardTitle>
          <CardDescription>
            Configurez une URL de notification et un secret indépendant pour vérifier les signatures.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={onSaveWebhookUrl} className="space-y-3">
            <label htmlFor="webhook-url" className="text-sm font-medium">URL de notification par défaut</label>
            <Input
              id="webhook-url"
              type="url"
              value={webhookUrl}
              onChange={(event) => setWebhookUrl(event.target.value)}
              placeholder="https://merchant.example/webhooks/yookpay"
              data-testid="input-webhook-url"
            />
            <p className="text-xs text-muted-foreground">
              L’URL doit être publique et utiliser HTTPS. Une URL envoyée dans une requête PayIn ou Payout la remplace pour cette transaction.
            </p>
            <Button type="submit" disabled={isSavingWebhookUrl} data-testid="button-save-webhook-url">
              {isSavingWebhookUrl ? "Enregistrement..." : "Enregistrer l’URL"}
            </Button>
          </form>

          <Separator />

          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium">Secret de signature</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {webhookSecretConfigured === null
                  ? "État du secret indisponible."
                  : webhookSecretConfigured
                    ? "Un secret individuel est actif pour votre compte."
                    : "Créez un secret pour vérifier les notifications reçues."}
              </p>
            </div>
            <Button
              type="button"
              variant={webhookSecretConfigured ? "outline" : "default"}
              disabled={webhookSecretConfigured === null}
              onClick={() => setRotateWebhookSecretOpen(true)}
              data-testid="button-rotate-webhook-secret"
            >
              {webhookSecretConfigured ? "Révoquer et renouveler" : "Créer le secret"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Changer le mot de passe */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4" />
            Changer le mot de passe
          </CardTitle>
          <CardDescription>Choisissez un mot de passe d'au moins 6 caractères.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onRequestPasswordChangeCode)} className="space-y-4">

              <FormField
                control={form.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mot de passe actuel</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input type={showCurrent ? "text" : "password"} {...field} data-testid="input-current-password" />
                        <button type="button" onClick={() => setShowCurrent((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          aria-label={showCurrent ? "Masquer le mot de passe actuel" : "Afficher le mot de passe actuel"}
                          data-testid="button-toggle-current-password">
                          {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nouveau mot de passe</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input type={showNew ? "text" : "password"} {...field} data-testid="input-new-password" />
                        <button type="button" onClick={() => setShowNew((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          aria-label={showNew ? "Masquer le nouveau mot de passe" : "Afficher le nouveau mot de passe"}
                          data-testid="button-toggle-new-password">
                          {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirmer le nouveau mot de passe</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input type={showConfirm ? "text" : "password"} {...field} data-testid="input-confirm-password" />
                        <button type="button" onClick={() => setShowConfirm((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          aria-label={showConfirm ? "Masquer la confirmation du mot de passe" : "Afficher la confirmation du mot de passe"}
                          data-testid="button-toggle-confirm-password">
                          {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                disabled={isRequestingCode}
                className="w-full min-w-0 whitespace-nowrap text-center text-sm sm:w-auto"
                data-testid="button-request-password-code"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span className="min-w-0 whitespace-nowrap text-center">
                  {isRequestingCode ? "Envoi du code..." : "Mettre à jour le mot de passe"}
                </span>
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <AlertDialog open={rotateWebhookSecretOpen} onOpenChange={setRotateWebhookSecretOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {webhookSecretConfigured ? "Renouveler le secret webhook ?" : "Créer le secret webhook ?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {webhookSecretConfigured
                ? "L’ancien secret devient immédiatement invalide. Mettez à jour votre serveur avant de traiter les prochaines notifications."
                : "Le secret sera affiché une seule fois. Copiez-le et conservez-le côté serveur."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRotatingWebhookSecret}>Annuler</AlertDialogCancel>
            <Button
              type="button"
              onClick={() => void onRotateWebhookSecret()}
              disabled={isRotatingWebhookSecret}
              data-testid="button-confirm-webhook-secret"
            >
              {isRotatingWebhookSecret ? "Création..." : "Continuer"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={Boolean(newWebhookSecret)}
        onOpenChange={(open) => {
          if (!open) {
            setNewWebhookSecret("");
            setShowNewWebhookSecret(false);
          }
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-lg">
          <DialogHeader>
            <DialogTitle>Copiez votre secret webhook</DialogTitle>
            <DialogDescription>
              YookPay ne le réaffichera pas. Si vous le perdez, renouvelez-le; l’ancien sera alors révoqué.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Input
              type={showNewWebhookSecret ? "text" : "password"}
              readOnly
              value={newWebhookSecret}
              className="font-mono"
              aria-label="Secret de signature webhook"
            />
            <Button type="button" variant="outline" onClick={() => setShowNewWebhookSecret((value) => !value)}>
              {showNewWebhookSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
            <Button type="button" variant="outline" onClick={() => void onCopyWebhookSecret()} aria-label="Copier le secret webhook">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setNewWebhookSecret("")}>J’ai copié le secret</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Zone danger */}
      <Card className="border-rose-500/30">
        <CardHeader>
          <CardTitle className="text-base text-rose-600 flex items-center gap-2">
            <Trash2 className="h-4 w-4" />
            Zone dangereuse
          </CardTitle>
          <CardDescription>
            La suppression de votre compte est définitive. Toutes vos données seront effacées.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog
            open={deleteDialogOpen}
            onOpenChange={(open) => {
              setDeleteDialogOpen(open);
              if (!open && !isRequestingCode) setDeletePassword("");
            }}
          >
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="w-full sm:w-auto" data-testid="button-open-delete-account">
                <Trash2 className="h-4 w-4 mr-2" />
                Supprimer mon compte
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="w-[calc(100vw-2rem)] max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6">
              <AlertDialogHeader>
                <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
                <AlertDialogDescription>
                  Cette action est irréversible. Votre compte, vos portefeuilles et toutes vos transactions seront définitivement supprimés.
                  <br /><br />
                  Saisissez votre mot de passe. Un code de confirmation sera envoyé à votre adresse email.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <Input
                type="password"
                placeholder="Votre mot de passe"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="mt-2"
                data-testid="input-delete-account-password"
              />
              <AlertDialogFooter className="flex-col-reverse sm:flex-row">
                <AlertDialogCancel
                  onClick={() => setDeletePassword("")}
                  disabled={isRequestingCode}
                  className="w-full whitespace-nowrap"
                >
                  Annuler
                </AlertDialogCancel>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={onRequestDeleteCode}
                  disabled={!deletePassword || isRequestingCode}
                  className="w-full min-w-0 whitespace-nowrap text-center text-sm"
                  data-testid="button-request-delete-code"
                >
                  {isRequestingCode ? "Envoi du code..." : "Envoyer le code"}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      <Separator />

      <div className="text-center text-xs text-muted-foreground pb-4">
        YookPay · Plateforme de paiement africaine
      </div>

      <Dialog
        open={securityCodeAction !== null}
        onOpenChange={(open) => {
          if (!open && !isVerifyingCode) {
            setSecurityCodeAction(null);
            setSecurityCode("");
          }
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="text-left">
            <DialogTitle>
              {securityCodeAction === "deleteAccount"
                ? "Confirmer la suppression du compte"
                : "Confirmer le changement de mot de passe"}
            </DialogTitle>
            <DialogDescription>
              <span>Code envoyé à </span>
              <span className="font-medium text-foreground">{user?.email ?? "votre adresse email"}</span>
              <span>. Saisissez-le pour confirmer. Le code expire dans 10 minutes.</span>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onVerifySecurityCode} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="account-security-code" className="text-sm font-medium">
                Code à 6 chiffres
              </label>
              <Input
                id="account-security-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                value={securityCode}
                onChange={(event) => setSecurityCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                className="text-center text-xl tracking-[0.4em]"
                autoFocus
                data-testid="input-account-security-code"
              />
            </div>
            <DialogFooter className="flex-col-reverse sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => {
                  setSecurityCodeAction(null);
                  setSecurityCode("");
                }}
                disabled={isVerifyingCode}
                data-testid="button-cancel-security-code"
              >
                Annuler
              </Button>
              <Button
                type="submit"
                variant={securityCodeAction === "deleteAccount" ? "destructive" : "default"}
                className="w-full min-w-0 whitespace-nowrap text-center text-sm sm:w-auto"
                disabled={securityCode.length !== 6 || isVerifyingCode}
                data-testid="button-verify-account-security-code"
              >
                {isVerifyingCode
                  ? "Vérification..."
                  : securityCodeAction === "deleteAccount"
                    ? "Vérifier et supprimer"
                    : "Vérifier et enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
