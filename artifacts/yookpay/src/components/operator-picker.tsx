import { forwardRef, useState, type ButtonHTMLAttributes } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { OPERATOR_LABELS } from "@/lib/countries";
import { OperatorLogo } from "@/components/operator-logo";
import { cn } from "@/lib/utils";

type OperatorPickerProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "onChange"> & {
  operators: readonly string[];
  operatorLabels?: Record<string, string>;
  disabledOperators?: readonly string[];
  value?: string;
  onChange: (operator: string) => void;
  placeholder?: string;
};

export const OperatorPicker = forwardRef<HTMLButtonElement, OperatorPickerProps>(
  ({ operators, operatorLabels, disabledOperators = [], value, onChange, placeholder = "Sélectionner un opérateur", className, ...buttonProps }, ref) => {
    const [open, setOpen] = useState(false);
    const selected = operators.find((operator) => operator === value);
    const disabledOperatorSet = new Set(disabledOperators);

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
                <OperatorLogo operator={selected} size="sm" decorative />
                <span className="truncate font-medium">{operatorLabels?.[selected] ?? OPERATOR_LABELS[selected] ?? selected}</span>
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
              const disabled = disabledOperatorSet.has(operator);
              return (
                <button
                  key={operator}
                  type="button"
                  role="option"
                  aria-selected={active}
                  aria-disabled={disabled || undefined}
                  disabled={disabled}
                  data-testid={`option-operator-${operator.toLowerCase()}`}
                  onClick={() => choose(operator)}
                  className={cn(
                    "flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm transition-colors hover:bg-muted focus:bg-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                    active && "bg-primary/10",
                  )}
                >
                  <OperatorLogo operator={operator} size="sm" decorative />
                  <span className="min-w-0 flex-1 truncate font-medium">{operatorLabels?.[operator] ?? OPERATOR_LABELS[operator] ?? operator}</span>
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
