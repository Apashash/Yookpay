import type { ReactNode } from "react";
import { Menu, Moon, ShieldCheck, Sun } from "lucide-react";

export function PreviewShell({
  children,
  showVerification = false,
}: {
  children: ReactNode;
  showVerification?: boolean;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b border-border/70 bg-background/95 px-5 backdrop-blur">
        <Menu aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
        <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-primary p-1.5">
          <img src="/__mockup/images/yookpay-logo.png" alt="YookPay" className="h-full w-full object-contain" />
        </div>
        <div className="ml-auto flex items-center gap-3">
          {showVerification && (
            <span className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-1 text-xs text-primary-ink">
              <ShieldCheck className="h-3.5 w-3.5" /> Vérifié
            </span>
          )}
          <Moon aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
          <Sun aria-hidden="true" className="hidden h-4 w-4 text-muted-foreground" />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
