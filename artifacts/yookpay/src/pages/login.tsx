import { useAuth } from "@/lib/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { customFetch, useLogin, type User } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Link, useLocation } from "wouter";
import { useEffect, useState, type FormEvent } from "react";
import { YookPayLogo } from "@/components/yookpay-logo";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguagePicker } from "@/components/language-picker";
import { useLanguage, type TranslationKey } from "@/components/language-provider";
import { getAppSurface, getSurfaceUrl } from "@/lib/domains";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { QRCodeSVG } from "qrcode.react";
import { Eye, EyeOff } from "lucide-react";

const createLoginSchema = (t: (key: TranslationKey) => string) => z.object({
  email: z.string().email(t("auth.email.invalid")),
  password: z.string().min(1, t("auth.password.required")),
});

type LoginFormValues = z.infer<ReturnType<typeof createLoginSchema>>;

function isNetworkFetchFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { name?: unknown; status?: unknown; message?: unknown };
  if (typeof candidate.status === "number") return false;
  return (
    candidate.name === "TypeError" ||
    /load failed|failed to fetch|network error|network request failed/i.test(
      String(candidate.message ?? ""),
    )
  );
}

interface MaintenanceStatus {
  enabled: boolean;
  message: string | null;
}

export default function Login() {
  const { t } = useLanguage();
  const { login: setAuth, token, user, isLoading } = useAuth();
  const userRole = (user as (typeof user & { role?: string }) | null)?.role;
  const [, setLocation] = useLocation();
  const loginMutation = useLogin();
  const { toast } = useToast();
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [adminMfaRequired, setAdminMfaRequired] = useState(false);
  const [adminMfaSetup, setAdminMfaSetup] = useState<{
    setupToken: string;
    secret: string;
    otpauthUri: string;
    email: string;
  } | null>(null);
  const [adminMfaCode, setAdminMfaCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [enrolledAdmin, setEnrolledAdmin] = useState<User | null>(null);
  const { data: maintenance } = useQuery<MaintenanceStatus>({
    queryKey: ["maintenance-status"],
    queryFn: () => customFetch<MaintenanceStatus>("/api/maintenance/status"),
    refetchInterval: 10_000,
    staleTime: 0,
  });

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(createLoginSchema(t)),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    if (!isLoading && token) {
      const surface = getAppSurface(window.location.hostname);
      if (surface === "admin" && userRole !== "ADMIN") {
        window.location.replace(
          getSurfaceUrl("user", "/login", window.location.hostname, window.location.origin),
        );
        return;
      }
      setLocation(
        surface === "user" || userRole !== "ADMIN" ? "/dashboard" : "/admin",
      );
    }
  }, [token, userRole, isLoading, setLocation]);

  const onSubmit = (data: LoginFormValues) => {
    if (!turnstileToken) {
      toast({
        variant: "destructive",
        title: t("auth.login.failed"),
        description: "Validez la vérification anti-robot avant de continuer.",
      });
      return;
    }
    loginMutation.mutate(
      { data: { ...data, turnstileToken, ...(adminMfaRequired ? { totpCode: adminMfaCode } : {}) } as any },
      {
        onSuccess: (res) => {
          if ("mfaSetupRequired" in res && res.mfaSetupRequired) {
            setAdminMfaSetup({
              setupToken: res.setupToken,
              secret: res.secret,
              otpauthUri: res.otpauthUri,
              email: res.email,
            });
            setAdminMfaRequired(false);
            setAdminMfaCode("");
            return;
          }
          if ("mfaRequired" in res && res.mfaRequired) {
            setAdminMfaRequired(true);
            return;
          }
          if (!("user" in res)) return;

          const surface = getAppSurface(window.location.hostname);
          const role = (res.user as User & { role?: string }).role;
          if (surface === "admin" && role !== "ADMIN") {
            toast({
              variant: "destructive",
              title: t("auth.login.failed"),
              description: t("auth.login.checkCredentials"),
            });
            return;
          }

          setAuth(res.user, surface === "user" ? "/dashboard" : undefined);
          toast({
            title: t("auth.login.welcome"),
            description: t("auth.login.success"),
          });
        },
        onError: (err) => {
          const apiError = err as { data?: { error?: string; message?: string }; message?: string };
          const errorCode = apiError.data?.error;
          const errorMessage = apiError.data?.message ?? apiError.message;
          const isBanned = errorCode === "Banned";
          const isNetworkFailure = isNetworkFetchFailure(err);
          toast({
            variant: "destructive",
            title: isBanned ? t("auth.login.banned") : t("auth.login.failed"),
            description: isBanned
              ? t("auth.login.bannedCopy")
              : isNetworkFailure
                ? "Le serveur est momentanément injoignable. Réessayez; cette erreur ne prouve pas que le mot de passe est incorrect."
                : errorMessage || t("auth.login.checkCredentials"),
          });
        },
        onSettled: () => {
          setTurnstileToken("");
          setTurnstileResetKey((key) => key + 1);
        },
      }
    );
  };

  const enableAdminMfa = async (event: FormEvent) => {
    event.preventDefault();
    if (!adminMfaSetup || !/^\d{6}$/.test(adminMfaCode)) return;
    try {
      const result = await customFetch<{ user: User; recoveryCodes: string[] }>("/api/auth/admin-mfa/enable", {
        method: "POST",
        body: JSON.stringify({ setupToken: adminMfaSetup.setupToken, code: adminMfaCode }),
      });
      setEnrolledAdmin(result.user);
      setRecoveryCodes(result.recoveryCodes);
      setAdminMfaSetup(null);
      setAdminMfaCode("");
    } catch (error) {
      const message = (error as { data?: { message?: string }; message?: string })?.data?.message
        ?? (error as { message?: string }).message;
      toast({
        variant: "destructive",
        title: "Activation 2FA impossible",
        description: message ?? "Vérifiez le code de l’application et réessayez.",
      });
    }
  };

  const finishAdminMfaSetup = () => {
    if (!enrolledAdmin) return;
    const role = (enrolledAdmin as User & { role?: string }).role;
    setAuth(enrolledAdmin, role === "ADMIN" ? "/admin" : undefined);
    toast({ title: "2FA activée", description: "La connexion administrateur est maintenant protégée." });
    setRecoveryCodes(null);
  };

  if (isLoading) return null;

  return (
    <div className="auth-brand-split min-h-screen flex flex-col bg-background sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-md items-center justify-end gap-2 px-4 pt-4 sm:px-0">
        <LanguagePicker />
        <ThemeToggle />
      </div>
      <main className="my-auto w-full py-6">
        <div className="mx-4 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex justify-center mb-6">
            <YookPayLogo size="lg" />
          </div>
          <h2 className="text-center text-2xl font-bold tracking-tight text-foreground">
            {getAppSurface(window.location.hostname) === "admin"
              ? t("auth.login.admin")
              : t("auth.login.title")}
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {t("auth.login.noAccount")}{" "}
            <Link href="/register" className="font-medium text-primary hover:text-primary/80 transition-colors" data-testid="link-register">
              {t("auth.login.register")}
            </Link>
          </p>
        </div>

        <div className="mt-8 mx-4 sm:mx-auto sm:w-full sm:max-w-md">
          {maintenance?.enabled && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
            >
              <p className="font-semibold">{t("auth.login.maintenance")}</p>
              <p className="mt-1">
                {maintenance.message ?? t("auth.login.maintenanceDefault")}
              </p>
            </div>
          )}
          <div className="rounded-[14px] border border-border bg-card px-4 py-8 shadow sm:px-10">
            {recoveryCodes ? (
            <div className="space-y-5">
              <h3 className="text-lg font-semibold">Codes de récupération administrateur</h3>
              <p className="text-sm text-muted-foreground">Enregistrez ces codes maintenant. Chacun ne peut servir qu’une seule fois.</p>
              <ul className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-4 font-mono text-sm">
                {recoveryCodes.map((code) => <li key={code}>{code}</li>)}
              </ul>
              <Button className="w-full" onClick={finishAdminMfaSetup}>J’ai enregistré mes codes</Button>
            </div>
            ) : adminMfaSetup ? (
            <form onSubmit={enableAdminMfa} className="space-y-5">
              <h3 className="text-lg font-semibold">Activez la 2FA administrateur</h3>
              <p className="text-sm text-muted-foreground">Scannez le QR code avec votre application d’authentification, puis saisissez le code à 6 chiffres.</p>
              <div className="flex justify-center rounded-lg bg-white p-4">
                <QRCodeSVG value={adminMfaSetup.otpauthUri} size={190} />
              </div>
              <p className="break-all text-center font-mono text-xs text-muted-foreground">{adminMfaSetup.secret}</p>
              <Input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={adminMfaCode}
                onChange={(event) => setAdminMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                aria-label="Code de l’application d’authentification"
              />
              <Button className="w-full" type="submit" disabled={adminMfaCode.length !== 6}>Activer la 2FA</Button>
            </form>
            ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.email")}</FormLabel>
                    <FormControl>
                      <Input placeholder={t("auth.email.placeholder")} autoComplete="email" {...field} data-testid="input-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.password")}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="••••••••"
                          autoComplete="current-password"
                          className="pr-10"
                          {...field}
                          data-testid="input-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((visible) => !visible)}
                          className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={t(showPassword ? "auth.password.hide" : "auth.password.show")}
                          aria-pressed={showPassword}
                          data-testid="button-toggle-password"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {!adminMfaRequired && (
                <div className="-mt-3 text-right">
                  <Link
                    href="/forgot-password"
                    className="text-sm font-medium text-primary transition-colors hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    data-testid="button-forgot-password"
                  >
                    {t("auth.login.forgotPassword")}
                  </Link>
                </div>
              )}

              {adminMfaRequired && (
                <div className="space-y-2">
                  <FormLabel>Code de l’application d’authentification</FormLabel>
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={adminMfaCode}
                    onChange={(event) => setAdminMfaCode(event.target.value.replace(/[^0-9A-Za-z-]/g, "").slice(0, 32))}
                    placeholder="Code à 6 chiffres ou code de récupération"
                  />
                  <p className="text-xs text-muted-foreground">Les administrateurs doivent confirmer chaque connexion.</p>
                </div>
              )}

              <TurnstileWidget
                action="login"
                onToken={setTurnstileToken}
                resetKey={turnstileResetKey}
              />

              <Button
                type="submit"
                className="w-full"
                disabled={loginMutation.isPending || !turnstileToken}
                data-testid="button-submit"
              >
                {loginMutation.isPending ? t("auth.login.loading") : t("auth.login.submit")}
              </Button>
              </form>
            </Form>
            )}
          </div>
        </div>

        <div className="mt-6 text-center">
          <a
            href={getSurfaceUrl("public", "/", window.location.hostname, window.location.origin)}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            ← {t("auth.login.backHome")}
          </a>
        </div>
      </main>
    </div>
  );
}
