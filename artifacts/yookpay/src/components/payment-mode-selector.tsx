import { Bitcoin, Check, CreditCard, Smartphone } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type PaymentMode = "mobile" | "card" | "crypto";

const PAYMENT_MODES: Array<{
  value: PaymentMode;
  label: string;
  icon: LucideIcon;
  logo: string;
  logoAlt: string;
}> = [
  {
    value: "mobile",
    label: "Mobile Money",
    icon: Smartphone,
    logo: "/payment-methods/mobile-money-logos.webp",
    logoAlt: "MTN, Orange et Moov",
  },
  {
    value: "card",
    label: "Carte",
    icon: CreditCard,
    logo: "/payment-methods/card-logos.webp",
    logoAlt: "Visa, Mastercard et Apple Pay",
  },
  {
    value: "crypto",
    label: "Crypto",
    icon: Bitcoin,
    logo: "/payment-methods/crypto-logos.webp",
    logoAlt: "Bitcoin, Ethereum, Tether et USD Coin",
  },
];

interface PaymentModeSelectorProps {
  value: PaymentMode;
  onChange: (mode: PaymentMode) => void;
  modes?: readonly PaymentMode[];
  ariaLabel?: string;
}

export function PaymentModeSelector({
  value,
  onChange,
  modes = ["mobile", "card", "crypto"],
  ariaLabel = "Modes de paiement",
}: PaymentModeSelectorProps) {
  const visibleModes = PAYMENT_MODES.filter((mode) => modes.includes(mode.value));

  return (
    <div
      className={`grid min-w-0 gap-2 sm:gap-3 ${visibleModes.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}
      role="group"
      aria-label={ariaLabel}
    >
      {visibleModes.map((mode) => {
        const selected = value === mode.value;
        const isCrypto = mode.value === "crypto";
        const Icon = mode.icon;

        return (
          <button
            key={mode.value}
            type="button"
            aria-pressed={selected}
            aria-label={mode.label}
            data-testid={`payment-mode-${mode.value}`}
            onClick={() => onChange(mode.value)}
            className={`relative flex min-h-[132px] min-w-0 flex-col items-center justify-center rounded-2xl border-2 px-1.5 py-3 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:min-h-[154px] sm:px-3 sm:py-4 md:min-h-[190px] md:px-5 md:py-6 lg:min-h-[230px] lg:px-8 lg:py-7 ${
              isCrypto
                ? selected
                  ? "border-amber-400 bg-amber-50/70 shadow-sm dark:border-amber-500 dark:bg-amber-950/25"
                  : "border-border bg-background hover:border-amber-300/70 hover:bg-amber-50/30 dark:hover:bg-amber-950/10"
                : selected
                  ? "border-primary bg-primary/15 shadow-sm"
                  : "border-border bg-card hover:border-primary/60 hover:bg-muted/40"
            } ${isCrypto ? "focus-visible:ring-amber-500" : "focus-visible:ring-ring"}`}
          >
            {selected && (
              <span
                aria-hidden="true"
                className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full sm:right-3 sm:top-3 ${
                  isCrypto ? "bg-amber-500 text-white" : "bg-primary text-primary-foreground"
                }`}
              >
                <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={3} />
              </span>
            )}
            <span
              aria-hidden="true"
              className={`mx-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl sm:h-12 sm:w-12 md:h-16 md:w-16 lg:h-20 lg:w-20 ${
                mode.value === "mobile"
                  ? "bg-primary text-primary-foreground"
                  : mode.value === "card"
                    ? "bg-muted text-foreground"
                    : "rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/60 dark:text-amber-300"
              }`}
            >
              <Icon className="h-5 w-5 sm:h-6 sm:w-6 md:h-8 md:w-8 lg:h-10 lg:w-10" />
            </span>
            <span className="mt-2 block w-full min-w-0 whitespace-nowrap text-[10px] font-bold leading-tight text-foreground sm:text-sm md:text-lg lg:text-2xl">
              {mode.label}
            </span>
            <img
              src={mode.logo}
              alt={mode.logoAlt}
              className="mx-auto mt-2 h-5 max-w-full object-contain sm:mt-3 sm:h-7 md:mt-5 md:h-10 lg:h-12"
            />
          </button>
        );
      })}
    </div>
  );
}
