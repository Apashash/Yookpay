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

    mutation.mutate(
      { data: { email: data.email.trim(), turnstileToken } },
      {
        onSuccess: () => {
          window.sessionStorage.removeItem("yookpay-password-reset-token");
          window.sessionStorage.removeItem("yookpay-password-reset-code");
          window.sessionStorage.removeItem("yookpay-password-reset-code-verified");
          window.sessionStorage.setItem(
            "yookpay-password-reset-email",
            data.email.trim().toLowerCase(),
          );
          window.sessionStorage.setItem("yookpay-password-reset-notice", "sent");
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
