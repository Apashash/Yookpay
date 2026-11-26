import { OPERATOR_LABELS } from "@/lib/countries";
import { cn } from "@/lib/utils";
import africellLogo from "@/assets/operator-logos/africell.webp";
import airtelLogo from "@/assets/operator-logos/airtel.webp";
import freeLogo from "@/assets/operator-logos/free.webp";
import moovLogo from "@/assets/operator-logos/moov.webp";
import mpesaLogo from "@/assets/operator-logos/mpesa.webp";
import mtnLogo from "@/assets/operator-logos/mtn.webp";
import orangeLogo from "@/assets/operator-logos/orange.webp";
import tmoneyLogo from "@/assets/operator-logos/tmoney.webp";
import vodacomLogo from "@/assets/operator-logos/vodacom.webp";
import waveLogo from "@/assets/operator-logos/wave.webp";

const OPERATOR_LOGOS: Record<string, string> = {
  MTN: mtnLogo,
  ORANGE: orangeLogo,
  MOOV: moovLogo,
  WAVE: waveLogo,
  AIRTEL: airtelLogo,
  VODACOM: vodacomLogo,
  AFRICELL: africellLogo,
  FREE: freeLogo,
  TOGOCEL: tmoneyLogo,
  MPESA: mpesaLogo,
};

const OPERATOR_MARKS: Record<string, string> = {
  QMONEY: "Q",
  CELLCOM: "C",
  ZAMTEL: "Z",
  BANK_TRANSFER: "↔",
  CRYPTO: "₮",
};

const SIZE_CLASSES = {
  xs: "h-6 w-6 p-1",
  sm: "h-9 w-9 p-1.5",
  md: "h-11 w-11 p-2",
  xl: "h-28 w-28 p-4",
} as const;

const MARK_SIZE_CLASSES = {
  xs: "text-[8px]",
  sm: "text-[10px]",
  md: "text-xs",
  xl: "text-xl",
} as const;

type OperatorLogoProps = {
  operator: string;
  label?: string;
  size?: keyof typeof SIZE_CLASSES;
  decorative?: boolean;
  className?: string;
};

export function OperatorLogo({
  operator,
  label,
  size = "sm",
  decorative = false,
  className,
}: OperatorLogoProps) {
  const code = operator.trim().toUpperCase();
  const logo = OPERATOR_LOGOS[code];
  const accessibleLabel = (label ?? OPERATOR_LABELS[code] ?? operator.trim()) || "Opérateur";
  const mark = (OPERATOR_MARKS[code] ?? code.slice(0, 2)) || "?";

  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : accessibleLabel}
      aria-hidden={decorative || undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-white shadow-sm",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {logo ? (
        <img src={logo} alt="" decoding="async" className="h-full w-full object-contain" />
      ) : (
        <span
          className={cn(
            "flex h-full w-full items-center justify-center rounded-full bg-primary-soft font-semibold leading-none text-primary-ink",
            MARK_SIZE_CLASSES[size],
          )}
        >
          {mark}
        </span>
      )}
    </span>
  );
}
