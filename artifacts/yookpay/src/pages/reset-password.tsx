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

type ResetPasswordValues = {
  email: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
};
const RESET_TOKEN_STORAGE_KEY = "yookpay-password-reset-token";
const RESET_EMAIL_STORAGE_KEY = "yookpay-password-reset-email";
const RESET_REQUEST_NOTICE_STORAGE_KEY = "yookpay-password-reset-notice";

export default function ResetPassword() {
  const { t } = useLanguage();
  const [formError, setFormError] = useState("");
  const [completed, setCompleted] = useState(false);
  const [showRequestNotice] = useState(
    () => window.sessionStorage.getItem(RESET_REQUEST_NOTICE_STORAGE_KEY) === "sent",
  );
  const token = useMemo(
    () => {
      const urlToken = new URLSearchParams(window.location.search).get("token")?.trim() ?? "";
      return urlToken || window.sessionStorage.getItem(RESET_TOKEN_STORAGE_KEY) || "";
    },
    [],
  );
  const initialEmail = useMemo(
    () => window.sessionStorage.getItem(RESET_EMAIL_STORAGE_KEY) ?? "",
    [],
  );
  const schema = useMemo(
    () =>
      z.object({
        email: token ? z.string() : z.string().email(t("auth.email.invalid")),
        code: token
          ? z.string()
          : z.string().regex(/^\d{6}$/, t("auth.reset.complete.codeInvalid")),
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
    [t, token],
  );
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: initialEmail,
      code: "",
      newPassword: "",
      confirmPassword: "",
    },
  });
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const urlToken = searchParams.get("token")?.trim();
    const urlCode =
      new URLSearchParams(window.location.hash.replace(/^#/, "")).get("code") ??
      searchParams.get("code");
    if (urlToken) {
      window.sessionStorage.setItem(RESET_TOKEN_STORAGE_KEY, urlToken);
    }
    const savedEmail = window.sessionStorage.getItem(RESET_EMAIL_STORAGE_KEY);
    if (savedEmail && !form.getValues("email")) {
      form.setValue("email", savedEmail);
    }
    if (urlCode && /^\d{6}$/.test(urlCode)) {
      form.setValue("code", urlCode);
    }
    if (urlToken || urlCode) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    window.sessionStorage.removeItem(RESET_REQUEST_NOTICE_STORAGE_KEY);
  }, []);
  const mutation = useCompletePasswordReset();

  const onSubmit = (data: ResetPasswordValues) => {
    setFormError("");
    mutation.mutate(
      {
        data: token
          ? { token, newPassword: data.newPassword }
          : {
              email: data.email.trim(),
              code: data.code,
              newPassword: data.newPassword,
            },
      },
      {
        onSuccess: () => {
          window.sessionStorage.removeItem(RESET_TOKEN_STORAGE_KEY);
          window.sessionStorage.removeItem(RESET_EMAIL_STORAGE_KEY);
          window.sessionStorage.removeItem(RESET_REQUEST_NOTICE_STORAGE_KEY);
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
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {showRequestNotice && (
              <Alert role="status" className="border-primary/30" data-testid="status-reset-code-sent">
                <AlertDescription>{t("auth.reset.request.sent")}</AlertDescription>
              </Alert>
            )}
            {!token && (
              <>
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("auth.reset.complete.email")}</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          autoComplete="email"
                          {...field}
                          data-testid="input-reset-account-email"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("auth.reset.complete.code")}</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          placeholder={t("auth.reset.complete.codePlaceholder")}
                          {...field}
                          onChange={(event) =>
                            field.onChange(event.target.value.replace(/\D/g, "").slice(0, 6))
                          }
                          data-testid="input-reset-code"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}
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
