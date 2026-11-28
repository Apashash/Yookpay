import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "wouter";
import { z } from "zod";
import { useCompletePasswordReset } from "@workspace/api-client-react";
import { AuthPageShell } from "@/components/auth-page-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { useLanguage } from "@/components/language-provider";

type ResetPasswordValues = { newPassword: string; confirmPassword: string };
const RESET_TOKEN_STORAGE_KEY = "yookpay-password-reset-token";

export default function ResetPassword() {
  const { t } = useLanguage();
  const [formError, setFormError] = useState("");
  const [completed, setCompleted] = useState(false);
  const token = useMemo(
    () => {
      const urlToken = new URLSearchParams(window.location.search).get("token")?.trim() ?? "";
      return urlToken || window.sessionStorage.getItem(RESET_TOKEN_STORAGE_KEY) || "";
    },
    [],
  );
  useEffect(() => {
    const urlToken = new URLSearchParams(window.location.search).get("token")?.trim();
    if (urlToken) {
      window.sessionStorage.setItem(RESET_TOKEN_STORAGE_KEY, urlToken);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  const mutation = useCompletePasswordReset();
  const schema = useMemo(
    () =>
      z.object({
        newPassword: z
          .string()
          .min(12, t("auth.reset.passwordMin"))
          .max(72, t("auth.reset.passwordMax"))
          .refine((password) => new TextEncoder().encode(password).length <= 72, {
            message: t("auth.reset.passwordMax"),
          }),
        confirmPassword: z.string(),
      }).refine((values) => values.newPassword === values.confirmPassword, {
        path: ["confirmPassword"],
        message: t("auth.reset.passwordMismatch"),
      }),
    [t],
  );
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const onSubmit = (data: ResetPasswordValues) => {
    if (!token) {
      setFormError(t("auth.reset.complete.missingToken"));
      return;
    }
    setFormError("");
    mutation.mutate(
      { data: { token, newPassword: data.newPassword } },
      {
        onSuccess: () => {
          window.sessionStorage.removeItem(RESET_TOKEN_STORAGE_KEY);
          setCompleted(true);
        },
        onError: (error) => {
          const apiError = error as { data?: { message?: string }; message?: string };
          setFormError(apiError.data?.message ?? apiError.message ?? t("auth.reset.complete.failed"));
        },
      },
    );
  };

  return (
    <AuthPageShell
      title={t("auth.reset.complete.title")}
      description={t("auth.reset.complete.copy")}
    >
      {completed ? (
        <div className="space-y-4">
          <Alert role="status" className="border-primary/30">
            <AlertDescription>{t("auth.reset.complete.success")}</AlertDescription>
          </Alert>
          <Button asChild className="w-full">
            <Link href="/login">{t("auth.reset.request.back")}</Link>
          </Button>
        </div>
      ) : !token ? (
        <div className="space-y-4">
          <Alert variant="destructive" role="alert">
            <AlertDescription>{t("auth.reset.complete.missingToken")}</AlertDescription>
          </Alert>
          <Button asChild className="w-full">
            <Link href="/forgot-password">{t("auth.reset.request.submit")}</Link>
          </Button>
        </div>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("auth.reset.complete.password")}</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="new-password"
                      {...field}
                      data-testid="input-new-password"
                    />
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
                  <FormLabel>{t("auth.reset.complete.confirm")}</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="new-password"
                      {...field}
                      data-testid="input-confirm-new-password"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {formError && (
              <div className="space-y-2">
                <Alert variant="destructive" role="alert">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
                <Link
                  href="/forgot-password"
                  className="inline-flex text-sm font-medium text-primary hover:text-primary/80"
                >
                  {t("auth.reset.request.newLink")}
                </Link>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={mutation.isPending}
              data-testid="button-change-password"
            >
              {mutation.isPending ? t("auth.reset.complete.loading") : t("auth.reset.complete.submit")}
            </Button>
          </form>
        </Form>
      )}
    </AuthPageShell>
  );
}
