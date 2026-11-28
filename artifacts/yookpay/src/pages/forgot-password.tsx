import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useLocation } from "wouter";
import { z } from "zod";
import { useRequestPasswordReset } from "@workspace/api-client-react";
import { AuthPageShell } from "@/components/auth-page-shell";
import { TurnstileWidget } from "@/components/turnstile-widget";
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

const RESET_EMAIL_STORAGE_KEY = "yookpay-password-reset-email";
const RESET_CODE_STORAGE_KEY = "yookpay-password-reset-code";
const RESET_CODE_VERIFIED_STORAGE_KEY = "yookpay-password-reset-code-verified";
const RESET_TOKEN_STORAGE_KEY = "yookpay-password-reset-token";
const RESET_REQUEST_CONFIRMED_STORAGE_KEY = "yookpay-password-reset-request-confirmed";
const RESET_REQUEST_NOTICE_STORAGE_KEY = "yookpay-password-reset-notice";

export default function ForgotPassword() {
  const { t } = useLanguage();
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [formError, setFormError] = useState("");
  const [, setLocation] = useLocation();
  const mutation = useRequestPasswordReset();

  const form = useForm<{ email: string }>({
    resolver: zodResolver(z.object({ email: z.string().email(t("auth.email.invalid")) })),
    defaultValues: { email: "" },
  });

  const onSubmit = (data: { email: string }) => {
    setFormError("");
    if (!turnstileToken) {
      setFormError("Validez la vérification anti-robot avant de continuer.");
      return;
    }

    window.sessionStorage.removeItem(RESET_EMAIL_STORAGE_KEY);
    window.sessionStorage.removeItem(RESET_CODE_STORAGE_KEY);
    window.sessionStorage.removeItem(RESET_CODE_VERIFIED_STORAGE_KEY);
    window.sessionStorage.removeItem(RESET_TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(RESET_REQUEST_CONFIRMED_STORAGE_KEY);
    window.sessionStorage.removeItem(RESET_REQUEST_NOTICE_STORAGE_KEY);

    mutation.mutate(
      { data: { email: data.email.trim(), turnstileToken } },
      {
        onSuccess: () => {
          window.sessionStorage.setItem(RESET_REQUEST_CONFIRMED_STORAGE_KEY, "yes");
          window.sessionStorage.setItem(
            RESET_EMAIL_STORAGE_KEY,
            data.email.trim().toLowerCase(),
          );
          window.sessionStorage.setItem(RESET_REQUEST_NOTICE_STORAGE_KEY, "sent");
          setLocation("/reset-password");
        },
        onError: (error) => {
          const apiError = error as { data?: { message?: string }; message?: string };
          setFormError(apiError.data?.message ?? apiError.message ?? t("auth.reset.request.failed"));
        },
        onSettled: () => {
          setTurnstileToken("");
          setTurnstileResetKey((key) => key + 1);
        },
      },
    );
  };

  return (
    <AuthPageShell
      title={t("auth.reset.request.title")}
      description={t("auth.reset.request.copy")}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("auth.email")}</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    placeholder={t("auth.email.placeholder")}
                    {...field}
                    data-testid="input-reset-email"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <TurnstileWidget
            action="password-reset"
            onToken={setTurnstileToken}
            resetKey={turnstileResetKey}
          />

          {formError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={mutation.isPending || !turnstileToken}
            data-testid="button-send-reset-code"
          >
            {mutation.isPending ? t("auth.reset.request.loading") : t("auth.reset.request.submit")}
          </Button>
        </form>
      </Form>
    </AuthPageShell>
  );
}
