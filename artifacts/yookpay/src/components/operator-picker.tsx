import { forwardRef, useState, type ButtonHTMLAttributes } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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

type OperatorPickerProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "onChange"> & {
  operators: readonly string[];
  value?: string;
  onChange: (operator: string) => void;
  placeholder?: string;
};

const OPERATOR_MARKS: Record<string, { mark: string; className: string }> = {
  QMONEY: { mark: "Q", className: "rounded-full bg-[#198754] text-white" },
  CELLCOM: { mark: "C", className: "rounded-lg bg-[#2457a6] text-white" },
  ZAMTEL: { mark: "Z", className: "rounded-lg bg-[#17864b] text-white" },
};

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

function OperatorMark({ operator }: { operator: string }) {
  const logo = OPERATOR_LOGOS[operator];
  if (logo) {
    return (
      <span aria-hidden="true" className="inline-flex h-7 w-10 shrink-0 overflow-hidden rounded-md border border-border/70 bg-white">
        <img src={logo} alt="" decoding="sync" className="h-full w-full object-contain p-0.5" />
      </span>
    );
  }

  const brand = OPERATOR_MARKS[operator] ?? {
    mark: operator.slice(0, 2).toUpperCase(),
    className: "rounded-lg bg-muted text-foreground",
  };
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-7 w-7 shrink-0 items-center justify-center text-[10px] font-extrabold leading-none",
        brand.className,
      )}
    >
      {brand.mark}
    </span>
  );
}

export const OperatorPicker = forwardRef<HTMLButtonElement, OperatorPickerProps>(
  ({ operators, value, onChange, placeholder = "Sélectionner un opérateur", className, ...buttonProps }, ref) => {
    const [open, setOpen] = useState(false);
    const selected = operators.find((operator) => operator === value);

    const choose = (operator: string) => {
      onChange(operator);
      setOpen(false);
    };

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            {...buttonProps}
            ref={ref}
            type="button"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 text-left text-sm transition-colors hover:bg-muted/40 focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
              className,
            )}
          >
            {selected ? (
              <span className="flex min-w-0 items-center gap-2">
                <OperatorMark operator={selected} />
                <span className="truncate font-medium">{OPERATOR_LABELS[selected] ?? selected}</span>
              </span>
            ) : (
              <span className="truncate text-muted-foreground">{placeholder}</span>
            )}
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={4}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="w-[var(--radix-popover-trigger-width)] p-1"
        >
          <div role="listbox" aria-label="Opérateurs disponibles">
            {operators.map((operator) => {
              const active = operator === value;
              return (
                <button
                  key={operator}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => choose(operator)}
                  className={cn(
                    "flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm transition-colors hover:bg-muted focus:bg-muted focus:outline-none",
                    active && "bg-primary/10",
                  )}
                >
                  <OperatorMark operator={operator} />
                  <span className="min-w-0 flex-1 truncate font-medium">{OPERATOR_LABELS[operator] ?? operator}</span>
                  {active && <Check className="h-4 w-4 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    );
  },
);

OperatorPicker.displayName = "OperatorPicker";
