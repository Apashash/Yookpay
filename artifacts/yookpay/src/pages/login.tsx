import { useAuth } from "@/lib/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { customFetch, useLogin } from "@workspace/api-client-react";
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
import { useEffect, useState } from "react";
import { YookPayLogo } from "@/components/yookpay-logo";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguagePicker } from "@/components/language-picker";
import { useLanguage, type TranslationKey } from "@/components/language-provider";
import { getAppSurface, getSurfaceUrl } from "@/lib/domains";
import { TurnstileWidget } from "@/components/turnstile-widget";

const createLoginSchema = (t: (key: TranslationKey) => string) => z.object({
  email: z.string().email(t("auth.email.invalid")),
  password: z.string().min(1, t("auth.password.required")),
});

type LoginFormValues = z.infer<ReturnType<typeof createLoginSchema>>;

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
      { data: { ...data, turnstileToken } as any },
      {
        onSuccess: (res) => {
          const surface = getAppSurface(window.location.hostname);
          const role = (res.user as typeof res.user & { role?: string }).role;
          if (surface === "admin" && role !== "ADMIN") {
            toast({
              variant: "destructive",
              title: t("auth.login.failed"),
              description: t("auth.login.checkCredentials"),
            });
            return;
          }

          setAuth(res.token, res.user, surface === "user" ? "/dashboard" : undefined);
          toast({
            title: t("auth.login.welcome"),
            description: t("auth.login.success"),
          });
        },
        onError: (err) => {
          const isBanned = (err as any)?.error === "Banned";
          const errorMessage = (err as { error?: { message?: string } })?.error?.message;
          toast({
            variant: "destructive",
            title: isBanned ? t("auth.login.banned") : t("auth.login.failed"),
            description: isBanned
              ? t("auth.login.bannedCopy")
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

  if (isLoading) return null;

  return (
    <div className="min-h-screen flex flex-col justify-center bg-background sm:px-6 lg:px-8">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LanguagePicker />
        <ThemeToggle />
      </div>
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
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
                      <Input type="password" placeholder="••••••••" autoComplete="current-password" {...field} data-testid="input-password" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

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
    </div>
  );
}
