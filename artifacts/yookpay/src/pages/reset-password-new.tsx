import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { Link, useLocation } from "wouter";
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
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/components/language-provider";

type NewPasswordValues = {
  newPassword: string;
  confirmPassword: string;
};

const RESET_TOKEN_STORAGE_KEY = "yookpay-password-reset-token";
const RESET_EMAIL_STORAGE_KEY = "yookpay-password-reset-email";
const RESET_CODE_STORAGE_KEY = "yookpay-password-reset-code";
const RESET_CODE_VERIFIED_STORAGE_KEY = "yookpay-password-reset-code-verified";
const RESET_REQUEST_CONFIRMED_STORAGE_KEY = "yookpay-password-reset-request-confirmed";
const RESET_REQUEST_NOTICE_STORAGE_KEY = "yookpay-password-reset-notice";

export default function ResetPasswordNew() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const [formError, setFormError] = useState("");
  const [completed, setCompleted] = useState(false);
  const [ready, setReady] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const { toast } = useToast();
  const token = useMemo(
    () => window.sessionStorage.getItem(RESET_TOKEN_STORAGE_KEY) ?? "",
    [],
  );
  const email = useMemo(
    () => window.sessionStorage.getItem(RESET_EMAIL_STORAGE_KEY) ?? "",
    [],
  );
  const code = useMemo(
    () => window.sessionStorage.getItem(RESET_CODE_STORAGE_KEY) ?? "",
    [],
  );
  const schema = useMemo(
    () =>
      z.object({
        newPassword: z
          .string()
          .min(6, t("auth.reset.passwordMin"))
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
  const form = useForm<NewPasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });
  const mutation = useCompletePasswordReset();

  useEffect(() => {
    const hasVerifiedCode =
      window.sessionStorage.getItem(RESET_CODE_VERIFIED_STORAGE_KEY) === "yes" &&
      Boolean(email && /^\d{6}$/.test(code));
    if (!token && !hasVerifiedCode) {
      setLocation("/reset-password");
      return;
    }
    setReady(true);
  }, []);

  const onSubmit = (data: NewPasswordValues) => {
    setFormError("");
    mutation.mutate(
      {
        data: token
          ? { token, newPassword: data.newPassword }
          : { email: email.trim(), code, newPassword: data.newPassword },
      },
      {
        onSuccess: () => {
          window.sessionStorage.removeItem(RESET_TOKEN_STORAGE_KEY);
          window.sessionStorage.removeItem(RESET_EMAIL_STORAGE_KEY);
          window.sessionStorage.removeItem(RESET_CODE_STORAGE_KEY);
          window.sessionStorage.removeItem(RESET_CODE_VERIFIED_STORAGE_KEY);
          window.sessionStorage.removeItem(RESET_REQUEST_CONFIRMED_STORAGE_KEY);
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

  const onInvalidSubmit = (errors: FieldErrors<NewPasswordValues>) => {
    const mismatchMessage = errors.confirmPassword?.message;
    if (typeof mismatchMessage === "string") {
      toast({
        variant: "destructive",
        title: mismatchMessage,
      });
    }
  };

  if (!ready) {
    return <div className="p-6 text-center text-muted-foreground" role="status">{t("auth.reset.complete.loading")}</div>;
  }

  return (
    <AuthPageShell
      title={t("auth.reset.complete.title")}
      description={t("auth.reset.complete.copy")}
    >
      {completed ? (
        <div className="space-y-4">
          <Alert role="status" className="border-primary/30" data-testid="status-reset-complete">
            <AlertDescription>{t("auth.reset.complete.success")}</AlertDescription>
          </Alert>
          <Button asChild className="w-full">
            <Link href="/login">{t("auth.reset.request.back")}</Link>
          </Button>
        </div>
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit, onInvalidSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("auth.reset.complete.password")}</FormLabel>
                  <FormControl>
                    <div className="relative" style={{ position: "relative" }}>
                      <Input
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="pr-12"
                        {...field}
                        data-testid="input-new-password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:bg-muted"
                        style={{
                          position: "absolute",
                          right: "0.5rem",
                          top: "50%",
                          transform: "translateY(-50%)",
                          zIndex: 1,
                        }}
                        aria-label={showPassword ? t("auth.password.hide") : t("auth.password.show")}
                        onClick={() => setShowPassword((visible) => !visible)}
                        data-testid="button-toggle-new-password"
                      >
                        {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                      </Button>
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
                  <FormLabel>{t("auth.reset.complete.confirm")}</FormLabel>
                  <FormControl>
                    <div className="relative" style={{ position: "relative" }}>
                      <Input
                        type={showConfirmation ? "text" : "password"}
                        autoComplete="new-password"
                        className="pr-12"
                        {...field}
                        data-testid="input-confirm-new-password"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:bg-muted"
                        style={{
                          position: "absolute",
                          right: "0.5rem",
                          top: "50%",
                          transform: "translateY(-50%)",
                          zIndex: 1,
                        }}
                        aria-label={showConfirmation ? t("auth.password.hide") : t("auth.password.show")}
                        onClick={() => setShowConfirmation((visible) => !visible)}
                        data-testid="button-toggle-confirm-password"
                      >
                        {showConfirmation ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                      </Button>
                    </div>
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
                  href="/reset-password"
                  className="inline-flex text-sm font-medium text-primary hover:text-primary/80"
                >
                  {t("auth.reset.complete.backToCode")}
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
