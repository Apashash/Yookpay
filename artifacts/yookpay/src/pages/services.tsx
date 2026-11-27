import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { OperatorLogo } from "@/components/operator-logo";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface FeeEntry {
  rate: number;
  pixpay: number;
  margin: number;
  minFee: number;
  maxFee: number | null;
  isCustom: boolean;
}

interface OperatorFee {
  name: string;
  deposit: FeeEntry;
  withdrawal: FeeEntry;
  transfer: FeeEntry;
}

interface CountryFees {
  currency: string;
  operators: OperatorFee[];
}

interface ServicesData {
  fees: Record<string, CountryFees>;
  hasCustomFees: boolean;
}

function pct(rate: number) {
  return `${(rate * 100).toFixed(1)} %`;
}

function FeeCell({ entry }: { entry: FeeEntry }) {
  return (
    <div className="text-right">
      <div className="font-semibold text-foreground">{pct(entry.rate)}</div>
    </div>
  );
}

export default function Services() {
  const [openItems, setOpenItems] = useState<string[]>([]);

  const { data, isLoading, error } = useQuery<ServicesData>({
    queryKey: ["services-fees"],
    queryFn: () => customFetch<ServicesData>("/api/services/fees"),
    staleTime: 60_000,
  });

  const supportedCountries = data
    ? COUNTRIES.flatMap((country) => {
        const fees = data.fees[country.code];
        return fees ? [{ country, fees }] : [];
      })
    : [];
  const supportedCurrencyCount = new Set(
    supportedCountries.map(({ fees }) => fees.currency),
  ).size;
  const supportedOperatorCount = supportedCountries.reduce(
    (sum, { fees }) => sum + fees.operators.length,
    0,
  );

  return (
    <div className="mx-auto min-w-0 max-w-4xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mes Services</h1>
      </div>

      {/* Summary stats */}
      {data && (
        <div className="grid min-w-0 grid-cols-3 gap-2 sm:gap-4">
          <Card className="min-w-0">
            <CardContent className="min-w-0 px-3 pt-5 sm:px-6">
              <p className="text-3xl font-bold text-primary">{supportedCountries.length}</p>
              <p className="mt-1 min-w-0 break-words text-[13px] leading-tight text-muted-foreground sm:text-sm">Pays couverts</p>
            </CardContent>
          </Card>
          <Card className="min-w-0">
            <CardContent className="min-w-0 px-3 pt-5 sm:px-6">
              <p className="text-3xl font-bold text-primary">{supportedOperatorCount}</p>
              <p className="mt-1 min-w-0 break-words text-[13px] leading-tight text-muted-foreground sm:text-sm">Opérateurs supportés</p>
            </CardContent>
          </Card>
          <Card className="min-w-0">
            <CardContent className="min-w-0 px-3 pt-5 sm:px-6">
              <p className="text-3xl font-bold text-primary">{supportedCurrencyCount}</p>
              <p className="mt-1 min-w-0 break-words text-[13px] leading-tight text-muted-foreground sm:text-sm">Devises disponibles</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm">
          Impossible de charger les frais. Veuillez réessayer.
        </div>
      )}

      {/* Fee table by country */}
      {data && (
        <Accordion
          type="multiple"
          value={openItems}
          onValueChange={setOpenItems}
          className="space-y-2"
        >
          {supportedCountries.map(({ country, fees }) => {
            return (
              <AccordionItem
                key={country.code}
                value={country.code}
                className="border rounded-lg px-0 overflow-hidden"
              >
                <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 transition-colors [&[data-state=open]]:bg-muted/40">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="text-2xl">{country.flag}</span>
                    <div className="min-w-0 flex-1 text-left">
                      <div className="min-w-0 break-words font-semibold text-base leading-tight">
                        {country.name}
                      </div>
                      <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <Badge variant="outline" className="text-xs font-mono">
                          {fees.currency}
                        </Badge>
                        <span className="break-words text-xs text-muted-foreground">
                          {fees.operators.length} opérateur{fees.operators.length > 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>
                  </div>
                </AccordionTrigger>

                <AccordionContent className="px-0 pb-0">
                  <div className="border-t">
                    {/* Column headers */}
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 px-4 py-2 bg-muted/20 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      <div className="min-w-0 break-words">Opérateur</div>
                      <div className="text-right">Dépôt</div>
                      <div className="text-right">Retrait</div>
                    </div>

                    {fees.operators.map((op, idx) => (
                      <div
                        key={op.name}
                        className={`grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 px-4 py-3 items-center ${idx !== fees.operators.length - 1 ? "border-b" : ""}`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <OperatorLogo operator={op.name} size="sm" decorative />
                          <div className="min-w-0">
                            <div className="break-words font-medium text-sm">{OPERATOR_LABELS[op.name] ?? op.name}</div>
                          </div>
                        </div>
                        <FeeCell entry={op.deposit} />
                        <FeeCell entry={op.withdrawal} />
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}

    </div>
  );
}
