import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type TransactionSummaryRowProps = {
  label: ReactNode;
  value: ReactNode;
  testId: string;
  amount?: boolean;
  emphasized?: boolean;
  tone?: "default" | "positive" | "negative";
};

export function TransactionSummaryRow({
  label,
  value,
  testId,
  amount = false,
  emphasized = false,
  tone = "default",
}: TransactionSummaryRowProps) {
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-1 gap-1 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-x-4",
        emphasized && "font-semibold",
      )}
      data-testid={`summary-row-${testId}`}
    >
      <span className={cn("min-w-0 break-words", emphasized ? "text-foreground" : "text-muted-foreground")}>
        {label}
      </span>
      <span
        className={cn(
          "block w-full min-w-0 max-w-full text-right sm:w-auto sm:justify-self-end",
          amount
            ? "overflow-x-auto whitespace-nowrap tabular-nums"
            : "whitespace-normal break-words",
          emphasized ? "font-semibold" : "font-medium",
          tone === "positive" && "text-emerald-600",
          tone === "negative" && "text-rose-500",
        )}
      >
        {value}
      </span>
    </div>
  );
}
