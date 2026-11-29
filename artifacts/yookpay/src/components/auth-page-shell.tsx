import type { ReactNode } from "react";
import { Link } from "wouter";
import { YookPayLogo } from "@/components/yookpay-logo";
import { LanguagePicker } from "@/components/language-picker";
import { ThemeToggle } from "@/components/theme-toggle";
import { useLanguage } from "@/components/language-provider";

export function AuthPageShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen flex flex-col bg-background px-4 py-4 sm:px-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-end gap-2">
        <LanguagePicker />
        <ThemeToggle />
      </div>
      <main className="my-auto w-full py-8">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex justify-center">
            <YookPayLogo size="lg" />
          </div>
          <h1 className="text-center text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          <p className="mt-2 text-center text-sm text-muted-foreground">{description}</p>
          <div className="mt-8 rounded-[14px] border border-border bg-card px-4 py-8 shadow sm:px-10">
            {children}
          </div>
          <p className="mt-6 text-center text-sm">
            <Link
              href="/login"
              className="font-medium text-primary transition-colors hover:text-primary/80"
            >
              ← {t("auth.reset.request.back")}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
