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
import { useEffect } from "react";
import { YookPayLogo } from "@/components/yookpay-logo";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { getAppSurface, getSurfaceUrl } from "@/lib/domains";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface MaintenanceStatus {
  enabled: boolean;
  message: string | null;
}

export default function Login() {
  const { login: setAuth, token, user, isLoading } = useAuth();
  const userRole = (user as (typeof user & { role?: string }) | null)?.role;
  const [, setLocation] = useLocation();
  const loginMutation = useLogin();
  const { toast } = useToast();
  const { data: maintenance } = useQuery<MaintenanceStatus>({
    queryKey: ["maintenance-status"],
    queryFn: () => customFetch<MaintenanceStatus>("/api/maintenance/status"),
    refetchInterval: 10_000,
    staleTime: 0,
  });

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    if (!isLoading && token) {
      const surface = getAppSurface(window.location.hostname);
      if (surface === "user" && userRole === "ADMIN") {
        window.location.replace(
          getSurfaceUrl("admin", "/login", window.location.hostname, window.location.origin),
        );
        return;
      }
      if (surface === "admin" && userRole !== "ADMIN") {
        window.location.replace(
          getSurfaceUrl("user", "/login", window.location.hostname, window.location.origin),
        );
        return;
      }
      setLocation(userRole === "ADMIN" ? "/admin" : "/dashboard");
    }
  }, [token, userRole, isLoading, setLocation]);

  const onSubmit = (data: LoginFormValues) => {
    loginMutation.mutate(
      { data },
      {
        onSuccess: (res) => {
          const surface = getAppSurface(window.location.hostname);
          const role = (res.user as typeof res.user & { role?: string }).role;
          if (surface === "user" && role === "ADMIN") {
            toast({
              variant: "destructive",
              title: "Connexion administrateur requise",
              description: "Ouvrez ashtech-backadmin.yookpay.com pour accéder au panneau administrateur.",
            });
            return;
          }
          if (surface === "admin" && role !== "ADMIN") {
            toast({
              variant: "destructive",
              title: "Espace réservé aux administrateurs",
              description: "Ouvrez backoffice-ashtech.yookpay.com pour accéder à votre compte utilisateur.",
            });
            return;
          }

          setAuth(res.token, res.user);
          toast({
            title: "Welcome back",
            description: "Successfully logged into YookPay.",
          });
        },
        onError: (err) => {
          const isBanned = (err as any)?.error === "Banned";
          const errorMessage = (err as { error?: { message?: string } })?.error?.message;
          toast({
            variant: "destructive",
            title: isBanned ? "Compte suspendu" : "Connexion échouée",
            description: isBanned
              ? "Votre compte a été suspendu. Contactez le support YookPay."
              : errorMessage || "Vérifiez vos identifiants et réessayez.",
          });
        },
      }
    );
  };

  if (isLoading) return null;

  return (
    <div className="min-h-screen flex flex-col justify-center bg-background sm:px-6 lg:px-8">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center mb-6">
          <YookPayLogo size="lg" />
        </div>
        <h2 className="text-center text-2xl font-bold tracking-tight text-foreground">
          {getAppSurface(window.location.hostname) === "admin"
            ? "Connexion administrateur"
            : "Connexion à votre compte"}
        </h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Pas encore de compte ?{" "}
          <Link href="/register" className="font-medium text-primary hover:text-primary/80 transition-colors" data-testid="link-register">
            S'inscrire
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        {maintenance?.enabled && (
          <div
            role="status"
            className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <p className="font-semibold">Maintenance en cours</p>
            <p className="mt-1">
              {maintenance.message ?? "YookPay est temporairement en maintenance. Réessayez plus tard."}
            </p>
          </div>
        )}
        <div className="bg-card py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-border">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Adresse email</FormLabel>
                    <FormControl>
                      <Input placeholder="vous@exemple.com" autoComplete="email" {...field} data-testid="input-email" />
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
                    <FormLabel>Mot de passe</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" autoComplete="current-password" {...field} data-testid="input-password" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button
                type="submit"
                className="w-full"
                disabled={loginMutation.isPending}
                data-testid="button-submit"
              >
                {loginMutation.isPending ? "Connexion..." : "Se connecter"}
              </Button>
            </form>
          </Form>
        </div>
      </div>

      <div className="mt-6 text-center">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          ← Retour à l'accueil
        </Link>
      </div>
    </div>
  );
}
