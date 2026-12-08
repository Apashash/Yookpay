import { useAuth } from "@/lib/auth";
import { useForm, type FieldErrors, type Resolver } from "react-hook-form";
import { z } from "zod";
import { customFetch, useRegister } from "@workspace/api-client-react";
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
import { Eye, EyeOff } from "lucide-react";
import { YookPayLogo } from "@/components/yookpay-logo";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useToast } from "@/hooks/use-toast";

import { getRegistrationCountries } from "@/lib/registration-countries";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguagePicker } from "@/components/language-picker";
import { useLanguage, type TranslationKey } from "@/components/language-provider";
import { CountryPicker } from "@/components/country-picker";
import { getSurfaceUrl } from "@/lib/domains";
import { TurnstileWidget } from "@/components/turnstile-widget";

const createRegisterSchema = (t: (key: TranslationKey) => string) => z
  .object({
    name:            z.string().min(2, t("auth.register.nameInvalid")),
    email:           z.string().email(t("auth.email.invalid")),
    country:         z.string().min(2, t("auth.register.countryRequired")),
    phone:           z.string().min(6, t("auth.register.phoneInvalid")),
    password:        z.string().min(6, t("auth.register.passwordShort")),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: t("auth.register.passwordMismatch"),
  });

type RegisterFormValues = z.infer<ReturnType<typeof createRegisterSchema>>;

interface MaintenanceStatus {
  enabled: boolean;
  message: string | null;
}

export default function Register() {
  const { t, language } = useLanguage();
  const { token, isLoading } = useAuth();
  const [, setLocation] = useLocation();
  const registerMutation = useRegister();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [formError, setFormError] = useState("");
  const { data: maintenance } = useQuery<MaintenanceStatus>({
    queryKey: ["maintenance-status"],
    queryFn: () => customFetch<MaintenanceStatus>("/api/maintenance/status"),
    refetchInterval: 10_000,
    staleTime: 0,
  });

  const registerSchema = useMemo(() => createRegisterSchema(t), [t]);
  const registerResolver = useMemo<Resolver<RegisterFormValues>>(
    () => async (values) => {
      const result = await registerSchema.safeParseAsync(values);
      if (result.success) {
        return { values: result.data, errors: {} };
      }

      const errors: FieldErrors<RegisterFormValues> = {};
      for (const issue of result.error.issues) {
        const fieldName = issue.path[0];
        if (typeof fieldName !== "string") continue;

        const name = fieldName as keyof RegisterFormValues;
        if (!errors[name]) {
          errors[name] = { type: issue.code, message: issue.message };
        }
      }
      return { values: {}, errors };
    },
    [registerSchema],
  );

  const form = useForm<RegisterFormValues>({
    resolver: registerResolver,
    shouldFocusError: true,
    defaultValues: {
      name: "",
      email: "",
      country: undefined,
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  const registrationCountries = useMemo(() => getRegistrationCountries(language), [language]);
  const selectedCountry = form.watch("country");
  const dialCode = registrationCountries.find((country) => country.code === selectedCountry)?.dialCode ?? "";

  useEffect(() => {
    if (!isLoading && token) setLocation("/dashboard");
  }, [token, isLoading, setLocation]);

  const syncAutofilledValues = (event: FormEvent<HTMLFormElement>) => {
    const submittedFields = new FormData(event.currentTarget);
    const fieldNames = ["name", "email", "phone", "password", "confirmPassword"] as const;

    for (const fieldName of fieldNames) {
      const value = submittedFields.get(fieldName);
      if (typeof value === "string") {
        form.setValue(fieldName, value, { shouldDirty: true, shouldValidate: false });
      }
    }
  };

  const handleInvalidSubmit = (errors: FieldErrors<RegisterFormValues>) => {
    const firstMessage = Object.values(errors)
      .map((error) => error?.message)
      .find((message): message is string => typeof message === "string");
    const message = firstMessage || t("auth.register.validationFailedCopy");

    setFormError(message);
    toast({
      variant: "destructive",
      title: t("auth.register.failed"),
      description: message,
    });
  };

  const onSubmit = (data: RegisterFormValues) => {
    setFormError("");
    if (!turnstileToken) {
      const message = t("auth.register.turnstileRequired");
      setFormError(message);
      toast({
        variant: "destructive",
        title: t("auth.register.failed"),
        description: message,
      });
      return;
    }
    const fullPhone = data.phone.startsWith("+") ? data.phone : `${dialCode}${data.phone}`;
    registerMutation.mutate(
      { data: { name: data.name, email: data.email, country: data.country, phone: fullPhone, password: data.password, turnstileToken } as any },
      {
        onSuccess: (res) => {
          setFormError("");
          setRegistrationComplete(true);
          toast({ title: t("auth.register.created"), description: res.message });
        },
        onError: (err: unknown) => {
          const apiErr = err as { data?: { error?: string; message?: string }; status?: number };
          const serverMsg = apiErr.data?.message ?? "";
          const isEmailTaken = apiErr.data?.error === "Conflict" || serverMsg === "Email already registered";
          const message = isEmailTaken
            ? t("auth.register.emailTakenCopy")
            : serverMsg || t("auth.register.failedCopy");
          setFormError(message);
          toast({
            variant: "destructive",
            title: isEmailTaken ? t("auth.register.emailTaken") : t("auth.register.failed"),
            description: message,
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

  if (registrationComplete) {
    return (
      <div className="auth-brand-split min-h-screen flex flex-col justify-center bg-background px-4 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-md rounded-[14px] border border-border bg-card px-6 py-8 text-center shadow">
          <div className="mb-5 flex justify-center"><YookPayLogo size="lg" /></div>
          <h1 className="text-2xl font-bold">{t("auth.register.created")}</h1>
          <p className="mt-3 text-muted-foreground">
            {t("auth.register.createdCopy")}
          </p>
          <Link href="/login" className="mt-6 inline-block font-medium text-primary hover:underline">
            {t("landing.login")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-brand-split min-h-screen flex flex-col bg-background py-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-md items-center justify-end gap-2 px-4 sm:px-0">
        <LanguagePicker />
        <ThemeToggle />
      </div>
      <main className="my-auto w-full py-6">
        {/* Header */}
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex justify-center mb-4">
            <YookPayLogo size="lg" />
          </div>
          <h2 className="text-center text-2xl font-bold tracking-tight text-foreground">
            {t("auth.register.title")}
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {t("auth.register.haveAccount")}{" "}
            <Link
              href="/login"
              className="font-medium text-primary hover:text-primary/80 transition-colors"
              data-testid="link-login"
            >
              {t("landing.login")}
            </Link>
          </p>
        </div>

        {/* Card */}
        <div className="mt-6 mx-4 sm:mx-auto sm:w-full sm:max-w-md">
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
          <div className="rounded-[14px] border border-border bg-card px-4 py-8 shadow sm:px-8">
          <Form {...form}>
            <form
              noValidate
              onSubmitCapture={syncAutofilledValues}
              onChangeCapture={() => {
                if (formError) setFormError("");
              }}
              onSubmit={form.handleSubmit(onSubmit, handleInvalidSubmit)}
              className="space-y-5"
            >

              {/* Nom complet */}
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.register.name")}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder={t("auth.register.namePlaceholder")}
                        autoComplete="name"
                        data-testid="input-name"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Adresse email */}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.email")}</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder={t("auth.email.placeholder")}
                        autoComplete="email"
                        data-testid="input-email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Pays */}
              <FormField
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.register.country")}</FormLabel>
                    <FormControl>
                      <CountryPicker
                        options={registrationCountries}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder={t("auth.register.countryPlaceholder")}
                        showCurrency={false}
                        data-testid="select-country"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Numéro de téléphone */}
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.register.phone")}</FormLabel>
                    <FormControl>
                      <div className="flex">
                        {dialCode && (
                          <div className="flex items-center px-3 border border-r-0 border-input rounded-l-md bg-muted text-sm text-muted-foreground font-medium select-none whitespace-nowrap">
                            {dialCode}
                          </div>
                        )}
                        <Input
                          type="tel"
                          placeholder="600 000 000"
                          autoComplete="tel"
                          className={dialCode ? "rounded-l-none" : ""}
                          data-testid="input-phone"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Mot de passe */}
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
                          autoComplete="new-password"
                          className="pr-10"
                          data-testid="input-password"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Confirmation mot de passe */}
              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("auth.register.confirmPassword")}</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showConfirm ? "text" : "password"}
                          placeholder="••••••••"
                          autoComplete="new-password"
                          className="pr-10"
                          data-testid="input-confirm-password"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirm((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          tabIndex={-1}
                        >
                          {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <TurnstileWidget
                action="register"
                onToken={setTurnstileToken}
                resetKey={turnstileResetKey}
              />

              {formError && (
                <div
                  id="register-form-error"
                  role="alert"
                  aria-live="assertive"
                  aria-atomic="true"
                  className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {formError}
                </div>
              )}

              <Button
                type="submit"
                className="w-full mt-2"
                disabled={registerMutation.isPending}
                aria-describedby={formError ? "register-form-error" : undefined}
                data-testid="button-submit"
              >
                {registerMutation.isPending ? t("auth.register.loading") : t("auth.register.submit")}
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
      </main>
    </div>
  );
}
