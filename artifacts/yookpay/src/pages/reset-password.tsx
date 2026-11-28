import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "wouter";
import { z } from "zod";
import { useLocation } from "wouter";
import {
  useResolvePasswordResetLink,
  useVerifyPasswordResetCode,
} from "@workspace/api-client-react";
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
};
const RESET_EMAIL_STORAGE_KEY = "yookpay-password-reset-email";
const RESET_CODE_STORAGE_KEY = "yookpay-password-reset-code";
const RESET_CODE_VERIFIED_STORAGE_KEY = "yookpay-password-reset-code-verified";
const RESET_TOKEN_STORAGE_KEY = "yookpay-password-reset-token";
const RESET_REQUEST_CONFIRMED_STORAGE_KEY = "yookpay-password-reset-request-confirmed";
const RESET_REQUEST_NOTICE_STORAGE_KEY = "yookpay-password-reset-notice";

export default function ResetPassword() {
  const { t } = useLanguage();
  const [formError, setFormError] = useState("");
  const [ready, setReady] = useState(false);
  const [linkResolveFailed, setLinkResolveFailed] = useState(false);
  const [, setLocation] = useLocation();
  const [showRequestNotice] = useState(
    () => window.sessionStorage.getItem(RESET_REQUEST_NOTICE_STORAGE_KEY) === "sent",
  );
  const initialEmail = useMemo(
    () => window.sessionStorage.getItem(RESET_EMAIL_STORAGE_KEY) ?? "",
    [],
  );
  const initialCode = useMemo(() => {
    const urlCode =
      new URLSearchParams(window.location.hash.replace(/^#/, "")).get("code") ??
      new URLSearchParams(window.location.search).get("code");
    return urlCode && /^\d{6}$/.test(urlCode)
      ? urlCode
      : window.sessionStorage.getItem(RESET_CODE_STORAGE_KEY) ?? "";
  }, []);
  const schema = useMemo(
    () =>
      z.object({
        email: z.string().email(t("auth.email.invalid")),
        code: z.string().regex(/^\d{6}$/, t("auth.reset.complete.codeInvalid")),
      }),
    [t],
  );
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: initialEmail,
      code: initialCode,
    },
  });
  const linkResolveMutation = useResolvePasswordResetLink();
  const mutation = useVerifyPasswordResetCode();

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const fragmentParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const urlToken = searchParams.get("token")?.trim();
    const urlCode = fragmentParams.get("code") ?? searchParams.get("code");
    const urlLinkToken = fragmentParams.get("link") ?? searchParams.get("link");
    const hasValidUrlCode = Boolean(urlCode && /^\d{6}$/.test(urlCode));
    const hasValidLinkToken = Boolean(urlLinkToken && /^[A-Za-z0-9_-]{40,128}$/.test(urlLinkToken));
    const hasConfirmedRequest =
      window.sessionStorage.getItem(RESET_REQUEST_CONFIRMED_STORAGE_KEY) === "yes";
    if (!urlToken && !hasValidUrlCode && !hasValidLinkToken && !hasConfirmedRequest) {
      setLocation("/forgot-password");
      return;
    }
    if (!urlToken) {
      window.sessionStorage.removeItem(RESET_CODE_VERIFIED_STORAGE_KEY);
    }
    if (urlToken) {
      window.sessionStorage.setItem(RESET_TOKEN_STORAGE_KEY, urlToken);
      setLocation("/reset-password/new-password");
      return;
    }
    if (urlLinkToken && hasValidLinkToken) {
      if (urlCode && /^\d{6}$/.test(urlCode)) {
        form.setValue("code", urlCode);
        window.sessionStorage.setItem(RESET_CODE_STORAGE_KEY, urlCode);
      }
      linkResolveMutation.mutate(
        { data: { linkToken: urlLinkToken } },
        {
          onSuccess: ({ email }) => {
            const normalizedEmail = email.trim().toLowerCase();
            form.setValue("email", normalizedEmail);
            window.sessionStorage.setItem(RESET_EMAIL_STORAGE_KEY, normalizedEmail);
            window.sessionStorage.setItem(RESET_REQUEST_CONFIRMED_STORAGE_KEY, "yes");
            window.history.replaceState(null, "", window.location.pathname);
            setReady(true);
          },
          onError: () => {
            window.history.replaceState(null, "", window.location.pathname);
            setLinkResolveFailed(true);
            setReady(true);
          },
        },
      );
      return;
    }
    setReady(true);
    const savedEmail = window.sessionStorage.getItem(RESET_EMAIL_STORAGE_KEY);
    if (savedEmail && !form.getValues("email")) {
      form.setValue("email", savedEmail);
    }
    if (urlCode && /^\d{6}$/.test(urlCode)) {
      form.setValue("code", urlCode);
      window.sessionStorage.setItem(RESET_CODE_STORAGE_KEY, urlCode);
    }
    if (urlToken || urlCode) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    window.sessionStorage.removeItem(RESET_REQUEST_NOTICE_STORAGE_KEY);
  }, []);

  const onSubmit = (data: ResetPasswordValues) => {
    setFormError("");
    mutation.mutate(
      {
        data: { email: data.email.trim(), code: data.code },
      },
      {
        onSuccess: () => {
          window.sessionStorage.setItem(RESET_EMAIL_STORAGE_KEY, data.email.trim().toLowerCase());
          window.sessionStorage.setItem(RESET_CODE_STORAGE_KEY, data.code);
          window.sessionStorage.setItem(RESET_CODE_VERIFIED_STORAGE_KEY, "yes");
          setLocation("/reset-password/new-password");
        },
        onError: (error) => {
          const apiError = error as { data?: { message?: string }; message?: string };
          setFormError(apiError.data?.message ?? apiError.message ?? t("auth.reset.complete.codeInvalid"));
        },
      },
    );
  };

  if (!ready) return null;

  return (
    <AuthPageShell
      title={t("auth.reset.verify.title")}
      description={t("auth.reset.verify.copy")}
    >
      {linkResolveFailed ? (
        <div className="space-y-4">
          <Alert variant="destructive" role="alert">
            <AlertDescription>{t("auth.reset.verify.linkInvalid")}</AlertDescription>
          </Alert>
          <Link
            href="/forgot-password"
            className="inline-flex text-sm font-medium text-primary hover:text-primary/80"
          >
            {t("auth.reset.request.newLink")}
          </Link>
        </div>
      ) : (
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {showRequestNotice && (
            <Alert role="status" className="border-primary/30" data-testid="status-reset-code-sent">
              <AlertDescription>{t("auth.reset.request.sent")}</AlertDescription>
            </Alert>
          )}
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
            data-testid="button-verify-reset-code"
          >
            {mutation.isPending ? t("auth.reset.verify.loading") : t("auth.reset.verify.continue")}
          </Button>
        </form>
      </Form>
      )}
    </AuthPageShell>
  );
}
