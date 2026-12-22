import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  RotateCw,
  Save,
  Zap,
} from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { customFetch } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { UsdtRateSettings } from "@/components/admin/usdt-rate-settings";
import { ConversionFeeSettings } from "@/components/admin/conversion-fee-settings";
import { OperatorLogo } from "@/components/operator-logo";
import { useToast } from "@/hooks/use-toast";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";
import { useCountryOperatorCatalog } from "@/lib/country-operator-catalog";
import { AdminQueryErrorDetail } from "@/components/admin/admin-query-error-detail";

type Provider = "PIXPAY" | "MAVIANCE" | "PAWAPAY" | "ACCOUNTPE" | "PAYDUNYA" | "MESOMB" | "AFRIBAPAY";
type TransactionType = "DEPOSIT" | "WITHDRAWAL";

interface OperationDraft {
  provider: Provider;
  providerFee: string;
  yookMargin: string;
}

interface OperatorFee {
  country: string;
  countryName: string;
  countryFlag: string | null;
  operator: string;
  operatorName: string;
  provider: Provider;
  providerDeposit: Provider;
  providerWithdrawal: Provider;
  providerMatchesBothRoutes: boolean;
  providerIsPayinOnly: boolean;
  availableProvidersDeposit: Provider[];
  availableProvidersWithdrawal: Provider[];
  providerFeeDeposit: number;
  providerFeeWithdrawal: number;
  providerFeesDeposit: Record<Provider, number>;
  providerFeesWithdrawal: Record<Provider, number>;
  yookMarginDeposit: number;
  yookMarginWithdrawal: number;
  enabled: boolean;
  isCustomized: boolean;
}

interface OperatorFeesResponse {
  operators: OperatorFee[];
  defaultMargin: number;
  accountPeConfigured: boolean;
  accountPePayinConfigured: boolean;
  accountPePayoutConfigured: boolean;
  paydunyaConfigured: boolean;
  paydunyaDepositConfigured: boolean;
  paydunyaWithdrawalConfigured: boolean;
  mesombConfigured: boolean;
  mesombCountries: string[];
  afribaPayConfigured: boolean;
  afribaPayDepositConfigured: boolean;
  afribaPayWithdrawalConfigured: boolean;
}

interface CurrencyMinimum {
  currency: string;
  minDeposit: number;
  minWithdrawal: number;
}

interface TransactionMinimumsResponse {
  currencies: CurrencyMinimum[];
}

interface AccountPeActivationResult {
  configuredMethods: number;
  configuredRoutes: number;
  countries: string[];
  inactiveCountries: string[];
  warning: string;
}

interface AfribapayWithdrawalActivationResult {
  updatedRoutes: number;
  countries: string[];
}

type PixPayOperation = "DEPOSIT" | "WITHDRAWAL";

interface PixPayServiceRow {
  country: string | null;
  operator: string;
  currency: string;
  type: PixPayOperation;
  service_id: number | string;
  active: boolean | number | string;
  notes?: string | null;
}

interface PixPayCatalogRoute {
  operator: string;
  flow?: string;
  testServiceIdDeposit?: number;
  testServiceIdWithdrawal?: number;
  dashboardServiceIdDeposit?: number;
  dashboardServiceIdWithdrawal?: number;
}

interface PixPayServicesResponse {
  services: PixPayServiceRow[];
  documentedCatalog: Array<{
    country: string;
    currency: string;
    operators: PixPayCatalogRoute[];
  }>;
  environment: "production" | "disabled";
}

interface PixPayServiceDraft {
  serviceId: string;
  active: boolean;
}

const PROVIDERS: { value: Provider; label: string }[] = [
  { value: "PIXPAY", label: "PixPay" },
  { value: "MAVIANCE", label: "Maviance" },
  { value: "PAWAPAY", label: "pawaPay" },
  { value: "ACCOUNTPE", label: "AccountPe · Mobile Money" },
  { value: "PAYDUNYA", label: "PayDunya" },
  { value: "MESOMB", label: "MeSomb" },
  { value: "AFRIBAPAY", label: "Afribapay" },
];

const PROVIDER_LABELS: Record<Provider, string> = {
  PIXPAY: "PixPay",
  MAVIANCE: "Maviance",
  PAWAPAY: "pawaPay",
  ACCOUNTPE: "AccountPe",
  PAYDUNYA: "PayDunya",
  MESOMB: "MeSomb",
  AFRIBAPAY: "Afribapay",
};

function percent(rate: number) {
  return `${(rate * 100).toFixed(2)}%`;
}

function numberFromPercent(value: string) {
  const parsed = Number.parseFloat(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function getRowTotal(providerFee: number, margin: number) {
  return percent(providerFee + margin);
}

export default function AdminFees() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [expandedCountries, setExpandedCountries] = useState<Set<string>>(
    () => new Set(),
  );
  const [pendingDeactivation, setPendingDeactivation] = useState<OperatorFee | null>(null);
  const [showAfribapayActivationConfirm, setShowAfribapayActivationConfirm] = useState(false);
  const [defaultMarginDraft, setDefaultMarginDraft] = useState("2.50");
  const [gridDrafts, setGridDrafts] = useState<Record<string, OperationDraft>>({});
  const [minimumDrafts, setMinimumDrafts] = useState<Record<string, { deposit: string; withdrawal: string }>>({});

  const feesQuery = useQuery({
    queryKey: ["/api/admin/operator-fees"],
    queryFn: () => customFetch("/api/admin/operator-fees") as Promise<OperatorFeesResponse>,
    retry: 1,
  });
  const minimumsQuery = useQuery({
    queryKey: ["/api/admin/transaction-minimums"],
    queryFn: () => customFetch("/api/admin/transaction-minimums") as Promise<TransactionMinimumsResponse>,
    retry: 1,
  });
  const countryCatalogQuery = useCountryOperatorCatalog();

  useEffect(() => {
    if (feesQuery.data) {
      setDefaultMarginDraft((feesQuery.data.defaultMargin * 100).toFixed(2));
    }
  }, [feesQuery.data]);

  useEffect(() => {
    if (!minimumsQuery.data) return;
    setMinimumDrafts(Object.fromEntries(minimumsQuery.data.currencies.map((item) => [
      item.currency,
      { deposit: String(item.minDeposit), withdrawal: String(item.minWithdrawal) },
    ])));
  }, [minimumsQuery.data]);

  const saveMinimumMutation = useMutation({
    mutationFn: (payload: { currency: string; minDeposit: number; minWithdrawal: number }) =>
      customFetch("/api/admin/transaction-minimums", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: async (_result, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/admin/transaction-minimums"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/transactions/minimums"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/transactions/crypto-min-amount"] }),
        queryClient.invalidateQueries({ queryKey: ["usdt-active-networks"] }),
      ]);
      toast({ title: `Minimums ${variables.currency} enregistrés` });
    },
    onError: () => toast({
      title: "Enregistrement impossible",
      description: "Les minimums de cette devise n’ont pas pu être enregistrés.",
      variant: "destructive",
    }),
  });

  const saveDefaultMarginMutation = useMutation({
    mutationFn: (margin: number) =>
      customFetch("/api/admin/margin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ margin }),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] });
      toast({ title: "Marge par défaut mise à jour" });
    },
    onError: () => toast({
      title: "Enregistrement impossible",
      description: "La marge par défaut n'a pas pu être enregistrée.",
      variant: "destructive",
    }),
  });

  const saveGridProviderMutation = useMutation({
    mutationFn: (payload: {
      country: string;
      operator: string;
      provider: Provider;
      transactionType: TransactionType;
      providerFeePercent: number;
      yookMarginPercent: number;
    }) =>
      customFetch("/api/admin/operator-fees", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] });
      setGridDrafts((current) => {
        const next = { ...current };
        delete next[`${variables.country}:${variables.operator}:${variables.transactionType}`];
        return next;
      });
      toast({
        title: `Ligne ${variables.transactionType === "DEPOSIT" ? "dépôt" : "retrait"} enregistrée`,
        description: "Le fournisseur et les frais sont enregistrés sur cette page. Les marges personnelles restent séparées.",
      });
    },
    onError: (error: unknown) => {
      const message =
        (error as { error?: { message?: string } })?.error?.message ||
        (error as { message?: string })?.message ||
        "Le fournisseur n’a pas pu être enregistré.";
      toast({ title: "Modification impossible", description: message, variant: "destructive" });
    },
  });

  const saveOperatorStatusMutation = useMutation({
    mutationFn: (payload: { country: string; operator: string; enabled: boolean }) =>
      customFetch("/api/admin/operator-status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] });
      setPendingDeactivation(null);
      toast({
        title: variables.enabled ? "Opérateur activé" : "Opérateur désactivé",
        description: variables.enabled
          ? "Les nouveaux dépôts et retraits sont de nouveau acceptés."
          : "Les nouveaux dépôts et retraits sont bloqués pour tous les comptes.",
      });
    },
    onError: () => toast({
      title: "Modification impossible",
      description: "Le statut de l’opérateur n’a pas pu être enregistré.",
      variant: "destructive",
    }),
  });

  const activateAccountPeMutation = useMutation({
    mutationFn: () =>
      customFetch<AccountPeActivationResult>("/api/admin/accountpe/activate-verified-catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] }),
        queryClient.invalidateQueries({ queryKey: ["available-operators"] }),
      ]);
      toast({
        title: `${result.configuredMethods} méthodes AccountPe activées`,
        description: `${result.countries.length} pays · ${result.configuredRoutes} routes dépôt/retrait. Pays non activé : ${result.inactiveCountries.join(", ")}. Les frais personnalisés n’ont pas été modifiés. ${result.warning}`,
      });
    },
    onError: (error: unknown) => {
      const raw =
        (error as { error?: { message?: string } })?.error?.message ||
        (error as { message?: string })?.message ||
          "L’activation de la liste AccountPe a échoué.";
      toast({ title: "Activation impossible", description: raw, variant: "destructive" });
    },
  });

  const activateAfribapayWithdrawalsMutation = useMutation({
    mutationFn: () =>
      customFetch<AfribapayWithdrawalActivationResult>(
        "/api/admin/operator-fees/activate-afribapay-withdrawals",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      ),
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] }),
        queryClient.invalidateQueries({ queryKey: ["available-operators"] }),
      ]);
      setShowAfribapayActivationConfirm(false);
      toast({
        title: `Afribapay défini pour ${result.updatedRoutes} retraits`,
        description: `${result.countries.length} pays. Les fournisseurs par compte et les frais ne changent pas.`,
      });
    },
    onError: (error: unknown) => {
      const message =
        (error as { error?: { message?: string } })?.error?.message ||
        (error as { message?: string })?.message ||
        "Les fournisseurs par défaut n’ont pas été modifiés.";
      toast({ title: "Activation impossible", description: message, variant: "destructive" });
    },
  });

  const feeRows = feesQuery.data?.operators ?? [];
  const groups = useMemo(
    () =>
      (countryCatalogQuery.data?.countries ?? []).map((country) => ({
        ...country,
        rows: feeRows.filter((row) => row.country === country.code),
      })).filter((country) => country.rows.length > 0),
    [feeRows, countryCatalogQuery.data],
  );
  const catalogPreview = countryCatalogQuery.isLoading ? (
    <Card className="flex min-h-24 items-center justify-center gap-2 p-6 text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" />
      Chargement du catalogue des pays…
    </Card>
  ) : countryCatalogQuery.isError ? (
    <Card className="flex flex-col items-center gap-3 p-6 text-center">
      <AlertTriangle className="h-6 w-6 text-destructive" />
      <p className="text-sm text-muted-foreground">Impossible de charger le catalogue des pays et opérateurs.</p>
      <Button variant="outline" onClick={() => countryCatalogQuery.refetch()}>
        <RotateCw className="mr-2 h-4 w-4" />
        Réessayer
      </Button>
    </Card>
  ) : (
    <section className="space-y-2" aria-label="Catalogue des pays et opérateurs">
      {countryCatalogQuery.data?.countries.map((country) => (
        <Card key={country.code} className="flex flex-wrap items-center gap-2 px-4 py-3">
          <span className="text-lg" aria-hidden="true">{country.flag}</span>
          <span className="mr-auto font-medium">{country.name}</span>
          {country.operators.map((operator) => (
            <Badge key={operator.code} variant="secondary">{operator.name}</Badge>
          ))}
        </Card>
      ))}
    </section>
  );

  function changeGridProvider(row: OperatorFee, transactionType: TransactionType, provider: Provider) {
    const availableProviders = transactionType === "DEPOSIT"
      ? row.availableProvidersDeposit
      : row.availableProvidersWithdrawal;
    if (!availableProviders.includes(provider)) {
      toast({
        title: "Fournisseur indisponible",
        description: "Cette route n’est pas configurée pour cet opérateur et cette opération.",
        variant: "destructive",
      });
      return;
    }

    const isDeposit = transactionType === "DEPOSIT";
    const providerFee = isDeposit
      ? row.providerFeesDeposit[provider]
      : row.providerFeesWithdrawal[provider];
    const key = `${row.country}:${row.operator}:${transactionType}`;
    setGridDrafts((current) => ({
      ...current,
      [key]: {
        ...(current[key] ?? {
          provider: isDeposit ? row.providerDeposit : row.providerWithdrawal,
          providerFee: ((isDeposit ? row.providerFeeDeposit : row.providerFeeWithdrawal) * 100).toFixed(2),
          yookMargin: ((isDeposit ? row.yookMarginDeposit : row.yookMarginWithdrawal) * 100).toFixed(2),
        }),
        provider,
        providerFee: (providerFee * 100).toFixed(2),
      },
    }));
  }

  function updateGridDraft(
    row: OperatorFee,
    transactionType: TransactionType,
    patch: Partial<OperationDraft>,
  ) {
    const isDeposit = transactionType === "DEPOSIT";
    const key = `${row.country}:${row.operator}:${transactionType}`;
    setGridDrafts((current) => ({
      ...current,
      [key]: {
        ...(current[key] ?? {
          provider: isDeposit ? row.providerDeposit : row.providerWithdrawal,
          providerFee: ((isDeposit ? row.providerFeeDeposit : row.providerFeeWithdrawal) * 100).toFixed(2),
          yookMargin: ((isDeposit ? row.yookMarginDeposit : row.yookMarginWithdrawal) * 100).toFixed(2),
        }),
        ...patch,
      },
    }));
  }

  function saveGridOperation(row: OperatorFee, transactionType: TransactionType, draft: OperationDraft) {
    const providerFeePercent = numberFromPercent(draft.providerFee);
    const yookMarginPercent = numberFromPercent(draft.yookMargin);
    const availableProviders = transactionType === "DEPOSIT"
      ? row.availableProvidersDeposit
      : row.availableProvidersWithdrawal;
    if (!availableProviders.includes(draft.provider)) {
      toast({
        title: "Fournisseur indisponible",
        description: "Choisissez un fournisseur actif pour cette route avant d’enregistrer.",
        variant: "destructive",
      });
      return;
    }
    if (!Number.isFinite(providerFeePercent) || providerFeePercent < 0 || providerFeePercent > 100 ||
        !Number.isFinite(yookMarginPercent) || yookMarginPercent < 0 || yookMarginPercent > 50) {
      toast({
        title: "Valeurs invalides",
        description: "Les frais fournisseur doivent être entre 0 et 100 %, et la marge entre 0 et 50 %.",
        variant: "destructive",
      });
      return;
    }
    saveGridProviderMutation.mutate({
      country: row.country,
      operator: row.operator,
      provider: draft.provider,
      transactionType,
      providerFeePercent,
      yookMarginPercent,
    });
  }

  function toggleCountry(countryCode: string) {
    setExpandedCountries((current) => {
      const next = new Set(current);
      if (next.has(countryCode)) next.delete(countryCode);
      else next.add(countryCode);
      return next;
    });
  }

  function saveDefaultMargin() {
    const value = numberFromPercent(defaultMarginDraft);
    if (!Number.isFinite(value) || value < 0 || value > 50) {
      toast({
        title: "Valeur invalide",
        description: "La marge par défaut doit être comprise entre 0 et 50 %.",
        variant: "destructive",
      });
      return;
    }
    saveDefaultMarginMutation.mutate(value / 100);
  }

  return (
    <div className="space-y-5 p-1">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Grille des frais</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Modifiez le fournisseur, les frais et la marge directement dans chaque ligne, puis enregistrez-la.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => activateAccountPeMutation.mutate()}
            disabled={activateAccountPeMutation.isPending || !feesQuery.data?.accountPePayinConfigured || !feesQuery.data?.accountPePayoutConfigured}
            title="Active la liste AccountPe vérifiée précédemment. L’accès du serveur au fournisseur reste nécessaire pour traiter les paiements."
          >
            {activateAccountPeMutation.isPending
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              : <RotateCw className="mr-2 h-4 w-4" />}
            Activer la liste vérifiée
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowAfribapayActivationConfirm(true)}
            disabled={
              activateAfribapayWithdrawalsMutation.isPending ||
              !feesQuery.data?.afribaPayWithdrawalConfigured
            }
            title="Définit Afribapay comme fournisseur global par défaut pour les retraits de son catalogue."
          >
            {activateAfribapayWithdrawalsMutation.isPending
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              : <RotateCw className="mr-2 h-4 w-4" />}
            Afribapay pour les retraits
          </Button>
        </div>
      </header>

      <details className="rounded-xl border bg-card">
        <summary className="cursor-pointer list-none px-4 py-4 font-medium">
          <span className="flex items-center justify-between gap-3">
            Minimums de dépôt et de retrait par devise
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </span>
        </summary>
        <div className="border-t px-4 py-4">
        {minimumsQuery.isLoading ? (
          <div className="flex min-h-16 items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Chargement des minimums…
          </div>
        ) : minimumsQuery.isError ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-destructive">
            <span>Impossible de charger les minimums par devise.</span>
            <Button size="sm" variant="outline" onClick={() => minimumsQuery.refetch()}>
              <RotateCw className="mr-2 h-4 w-4" /> Réessayer
            </Button>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {minimumsQuery.data?.currencies.map((item) => {
              const draft = minimumDrafts[item.currency] ?? {
                deposit: String(item.minDeposit),
                withdrawal: String(item.minWithdrawal),
              };
              const changed =
                Number(draft.deposit) !== item.minDeposit ||
                Number(draft.withdrawal) !== item.minWithdrawal;
              const minimumFloor = item.currency === "USDT" ? 0.01 : 1;
              const valid = Number.isFinite(Number(draft.deposit)) && Number(draft.deposit) >= minimumFloor &&
                Number.isFinite(Number(draft.withdrawal)) && Number(draft.withdrawal) >= minimumFloor;
              return (
                <div key={item.currency} className="rounded-lg border p-3" data-testid={`card-currency-minimum-${item.currency}`}>
                  <div className="mb-2 font-semibold">{item.currency}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="min-w-0 text-xs text-muted-foreground">
                      Dépôt minimum
                      <Input
                        type="number"
                        min={minimumFloor}
                        step={item.currency === "USDT" ? "0.01" : "1"}
                        className="mt-1"
                        value={draft.deposit}
                        aria-label={`Dépôt minimum ${item.currency}`}
                        data-testid={`input-min-deposit-${item.currency}`}
                        onChange={(event) => setMinimumDrafts((current) => ({
                          ...current,
                          [item.currency]: { ...draft, deposit: event.target.value },
                        }))}
                        disabled={saveMinimumMutation.isPending}
                      />
                    </label>
                    <label className="min-w-0 text-xs text-muted-foreground">
                      Retrait minimum
                      <Input
                        type="number"
                        min={minimumFloor}
                        step={item.currency === "USDT" ? "0.01" : "1"}
                        className="mt-1"
                        value={draft.withdrawal}
                        aria-label={`Retrait minimum ${item.currency}`}
                        data-testid={`input-min-withdrawal-${item.currency}`}
                        onChange={(event) => setMinimumDrafts((current) => ({
                          ...current,
                          [item.currency]: { ...draft, withdrawal: event.target.value },
                        }))}
                        disabled={saveMinimumMutation.isPending}
                      />
                    </label>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={changed ? "default" : "outline"}
                    className="mt-3 w-full"
                    data-testid={`button-save-currency-minimum-${item.currency}`}
                    disabled={!changed || !valid || saveMinimumMutation.isPending}
                    onClick={() => saveMinimumMutation.mutate({
                      currency: item.currency,
                      minDeposit: Number(draft.deposit),
                      minWithdrawal: Number(draft.withdrawal),
                    })}
                  >
                    {saveMinimumMutation.isPending
                      ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      : <Save className="mr-2 h-4 w-4" />}
                    Enregistrer les minimums
                  </Button>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </details>

      {feesQuery.isLoading ? (
        <div className="space-y-3">
          {catalogPreview}
          <Card className="flex min-h-24 items-center justify-center gap-2 p-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Chargement des frais configurés…
          </Card>
        </div>
      ) : feesQuery.isError ? (
        <div className="space-y-3">
          {catalogPreview}
          <Card className="flex flex-col items-center gap-3 p-8 text-center">
            <AlertTriangle className="h-6 w-6 text-destructive" />
            <p className="text-sm text-muted-foreground">Impossible de charger la grille des frais.</p>
            <AdminQueryErrorDetail error={feesQuery.error} endpoint="/api/admin/operator-fees" />
            <Button variant="outline" onClick={() => feesQuery.refetch()}>
              <RotateCw className="mr-2 h-4 w-4" />
              Réessayer
            </Button>
          </Card>
        </div>
      ) : countryCatalogQuery.isLoading || countryCatalogQuery.isError ? (
        catalogPreview
      ) : (
        <section className="space-y-3" aria-label="Frais globaux par pays">
          {groups.map((country) => {
            const isExpanded = expandedCountries.has(country.code);

            return (
              <Card key={country.code} className="overflow-hidden">
                <button
                  type="button"
                  className="flex w-full items-center gap-3 border-b px-4 py-3 text-left transition-colors hover:bg-muted/40"
                  aria-expanded={isExpanded}
                  onClick={() => toggleCountry(country.code)}
                  data-testid={`button-toggle-fee-country-${country.code.toLowerCase()}`}
                >
                  <span className="text-xl" aria-hidden="true">{country.flag}</span>
                  <span className="min-w-0 flex-1 text-lg font-medium text-muted-foreground">{country.name}</span>
                  {isExpanded
                    ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </button>

                {isExpanded && (
                  <div className="divide-y border-t">
                    {country.rows.map((row) => {
                      return (
                        <div
                          key={`${row.country}:${row.operator}`}
                          className={`px-3 py-4 sm:px-4 ${row.enabled ? "" : "bg-muted/30"}`}
                        >
                          <div className="mb-3 flex min-w-0 items-center gap-2.5">
                            <OperatorLogo operator={row.operator} size="md" decorative />
                            <span className="min-w-0 flex-1 truncate text-base font-bold">
                                {row.operatorName || OPERATOR_LABELS[row.operator] || row.operator}
                            </span>
                            {!row.enabled && (
                              <Badge variant="secondary" className="shrink-0 text-[10px]">Désactivé</Badge>
                            )}
                            <Switch
                              checked={row.enabled}
                              disabled={saveOperatorStatusMutation.isPending}
                              aria-label={`${row.enabled ? "Désactiver" : "Activer"} ${OPERATOR_LABELS[row.operator] ?? row.operator}`}
                              data-testid={`switch-operator-${row.country}-${row.operator.toLowerCase()}`}
                              onCheckedChange={(enabled) => {
                                if (!enabled) setPendingDeactivation(row);
                                else saveOperatorStatusMutation.mutate({
                                  country: row.country,
                                  operator: row.operator,
                                  enabled: true,
                                });
                              }}
                            />
                          </div>
                          <div className="space-y-2">
                            {([
                              {
                                type: "DEPOSIT" as const,
                                label: "DÉPÔT",
                                provider: row.providerDeposit,
                                availableProviders: row.availableProvidersDeposit,
                                providerFee: row.providerFeeDeposit,
                                margin: row.yookMarginDeposit,
                              },
                              {
                                type: "WITHDRAWAL" as const,
                                label: "RETRAIT",
                                provider: row.providerWithdrawal,
                                availableProviders: row.availableProvidersWithdrawal,
                                providerFee: row.providerFeeWithdrawal,
                                margin: row.yookMarginWithdrawal,
                              },
                            ]).map((operation) => {
                              const draftKey = `${row.country}:${row.operator}:${operation.type}`;
                              const draft = gridDrafts[draftKey] ?? {
                                provider: operation.provider,
                                providerFee: (operation.providerFee * 100).toFixed(2),
                                yookMargin: (operation.margin * 100).toFixed(2),
                              };
                              const providerFeeRate = numberFromPercent(draft.providerFee) / 100;
                              const marginRate = numberFromPercent(draft.yookMargin) / 100;
                              const defaultFeeDraft = (operation.providerFee * 100).toFixed(2);
                              const defaultMarginDraft = (operation.margin * 100).toFixed(2);
                              const hasChanges =
                                draft.provider !== operation.provider ||
                                draft.providerFee !== defaultFeeDraft ||
                                draft.yookMargin !== defaultMarginDraft;
                              return (
                              <div
                                key={operation.type}
                                className="grid grid-cols-[2rem_minmax(5.5rem,1.4fr)_minmax(3.1rem,.8fr)_minmax(3.1rem,.8fr)_minmax(2.8rem,.7fr)_2rem] items-end gap-1 max-[380px]:grid-cols-[1.9rem_minmax(4.6rem,1.2fr)_minmax(2.75rem,.7fr)_minmax(2.75rem,.7fr)_minmax(2.5rem,.6fr)_1.9rem] sm:grid-cols-[2.25rem_minmax(8rem,1.5fr)_minmax(5rem,.8fr)_minmax(5rem,.8fr)_minmax(4rem,.7fr)_2.25rem] sm:gap-2"
                              >
                                <span className="pb-2 text-[9px] font-semibold uppercase leading-none tracking-wide text-muted-foreground sm:text-[10px]">
                                  {operation.label}
                                </span>
                                <label className="min-w-0">
                                  <span className="mb-1 block truncate text-center text-[9px] leading-none text-muted-foreground sm:text-[11px]">
                                    Fournisseur
                                  </span>
                                  <Select
                                    value={draft.provider}
                                    onValueChange={(value) => changeGridProvider(row, operation.type, value as Provider)}
                                  >
                                    <SelectTrigger
                                      className="h-9 min-w-0 px-1.5 text-[10px] sm:px-2 sm:text-xs"
                                      data-testid={`select-global-provider-${row.country}-${row.operator.toLowerCase()}-${operation.type.toLowerCase()}`}
                                      aria-label={`Fournisseur par défaut pour le ${operation.label.toLowerCase()} ${OPERATOR_LABELS[row.operator] ?? row.operator} en ${country.name}`}
                                      disabled={saveGridProviderMutation.isPending}
                                    >
                                      <SelectValue className="truncate" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {PROVIDERS.map((item) => (
                                        <SelectItem
                                          key={item.value}
                                          value={item.value}
                                          disabled={!operation.availableProviders.includes(item.value)}
                                        >
                                          Global · {PROVIDER_LABELS[item.value]}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </label>
                                <div className="min-w-0">
                                  <span className="mb-1 block truncate text-center text-[9px] leading-none text-muted-foreground sm:text-[11px]">
                                    Frais
                                  </span>
                                  <Input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    className="h-9 min-w-0 px-1 text-center text-[11px] tabular-nums sm:text-sm"
                                    value={draft.providerFee}
                                    aria-label={`Frais fournisseur du ${operation.label.toLowerCase()} ${OPERATOR_LABELS[row.operator] ?? row.operator} en pourcentage`}
                                    data-testid={`value-provider-fee-${row.country}-${row.operator.toLowerCase()}-${operation.type.toLowerCase()}`}
                                    onChange={(event) => updateGridDraft(row, operation.type, { providerFee: event.target.value })}
                                    disabled={saveGridProviderMutation.isPending}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <span className="mb-1 block truncate text-center text-[9px] leading-none text-muted-foreground sm:text-[11px]">
                                    Marge
                                  </span>
                                  <Input
                                    type="number"
                                    min="0"
                                    max="50"
                                    step="0.01"
                                    className="h-9 min-w-0 px-1 text-center text-[11px] tabular-nums sm:text-sm"
                                    value={draft.yookMargin}
                                    aria-label={`Marge YookPay du ${operation.label.toLowerCase()} ${OPERATOR_LABELS[row.operator] ?? row.operator} en pourcentage`}
                                    data-testid={`value-yookpay-margin-${row.country}-${row.operator.toLowerCase()}-${operation.type.toLowerCase()}`}
                                    onChange={(event) => updateGridDraft(row, operation.type, { yookMargin: event.target.value })}
                                    disabled={saveGridProviderMutation.isPending}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <span className="mb-1 block truncate text-center text-[9px] leading-none text-muted-foreground sm:text-[11px]">
                                    Total
                                  </span>
                                  <span
                                    className="flex h-9 items-center justify-center whitespace-nowrap text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400 sm:text-sm"
                                    data-testid={`text-total-fee-${row.country}-${row.operator.toLowerCase()}-${operation.type.toLowerCase()}`}
                                  >
                                    {getRowTotal(
                                      Number.isFinite(providerFeeRate) ? providerFeeRate : 0,
                                      Number.isFinite(marginRate) ? marginRate : 0,
                                    )}
                                  </span>
                                </div>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant={hasChanges ? "default" : "outline"}
                                  className="h-8 w-8"
                                  aria-label={`Enregistrer les frais du ${operation.label.toLowerCase()} ${OPERATOR_LABELS[row.operator] ?? row.operator}`}
                                  title={`Enregistrer le ${operation.label.toLowerCase()}`}
                                  data-testid={`button-save-global-fee-${row.country}-${row.operator.toLowerCase()}-${operation.type.toLowerCase()}`}
                                  onClick={() => saveGridOperation(row, operation.type, draft)}
                                  disabled={!hasChanges || saveGridProviderMutation.isPending}
                                >
                                  {saveGridProviderMutation.isPending
                                    ? <Loader2 className="h-4 w-4 animate-spin" />
                                    : <Save className="h-4 w-4" />}
                                </Button>
                              </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })}
        </section>
      )}

      <details className="rounded-xl border bg-card">
        <summary className="cursor-pointer list-none px-4 py-4 font-medium">
          <span className="flex items-center justify-between gap-3">
            Marge par défaut des opérateurs non configurés
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </span>
        </summary>
        <div className="border-t px-4 py-4">
          <p className="mb-3 text-sm text-muted-foreground">
            Cette valeur sert de repli. Les frais personnalisés par compte et les réglages d’un opérateur restent prioritaires.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Marge par défaut en pourcentage"
              className="w-32 font-mono"
              type="number"
              min="0"
              max="50"
              step="0.01"
              value={defaultMarginDraft}
              onChange={(event) => setDefaultMarginDraft(event.target.value)}
            />
            <span className="text-sm text-muted-foreground">%</span>
            <Button
              size="sm"
              onClick={saveDefaultMargin}
              disabled={saveDefaultMarginMutation.isPending || feesQuery.isLoading}
            >
              {saveDefaultMarginMutation.isPending
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <Save className="mr-2 h-4 w-4" />}
              Enregistrer
            </Button>
          </div>
        </div>
      </details>

      <details className="rounded-xl border bg-card" aria-label="Paramètres USDT">
        <summary
          className="flex cursor-pointer list-none items-center justify-between gap-3 p-4"
          data-testid="summary-usdt-crypto"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="text-lg" aria-hidden="true">💎</span>
            <span className="font-semibold">USDT (Crypto TRC-20)</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <Badge variant="secondary">IziChangePay</Badge>
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </span>
        </summary>
        <div className="space-y-3 border-t p-4">
          <p className="text-sm text-muted-foreground">
            Dépôts blockchain et conversions USDT vers les monnaies locales.
          </p>
          <div className="flex flex-wrap justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm">
            <span>Dépôt USDT (blockchain)</span>
            <span className="text-muted-foreground">Frais réseau Tron</span>
          </div>
          <UsdtRateSettings />
        </div>
      </details>

      <ConversionFeeSettings />

      <Dialog open={!!pendingDeactivation} onOpenChange={(open) => !open && setPendingDeactivation(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Désactiver cet opérateur ?</DialogTitle>
            <DialogDescription>
              {pendingDeactivation
                ? `${OPERATOR_LABELS[pendingDeactivation.operator] ?? pendingDeactivation.operator} (${pendingDeactivation.country}) sera bloqué pour les nouveaux dépôts et retraits de tous les comptes. Les transactions déjà en cours ne seront pas annulées.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDeactivation(null)} disabled={saveOperatorStatusMutation.isPending}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={!pendingDeactivation || saveOperatorStatusMutation.isPending}
              onClick={() => pendingDeactivation && saveOperatorStatusMutation.mutate({
                country: pendingDeactivation.country,
                operator: pendingDeactivation.operator,
                enabled: false,
              })}
            >
              {saveOperatorStatusMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Désactiver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showAfribapayActivationConfirm}
        onOpenChange={setShowAfribapayActivationConfirm}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Définir Afribapay pour tous les retraits ?</DialogTitle>
            <DialogDescription>
              Cette action remplacera le fournisseur global enregistré pour chaque route du catalogue Afribapay actuel.
              Elle ne change ni les frais ni les fournisseurs personnalisés des comptes. Le résultat de chaque retrait
              dépend ensuite de la réponse d’Afribapay.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAfribapayActivationConfirm(false)}
              disabled={activateAfribapayWithdrawalsMutation.isPending}
            >
              Annuler
            </Button>
            <Button
              onClick={() => activateAfribapayWithdrawalsMutation.mutate()}
              disabled={activateAfribapayWithdrawalsMutation.isPending}
            >
              {activateAfribapayWithdrawalsMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Confirmer pour tous les retraits
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminFeeOperatorEditor() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [, params] = useRoute("/admin/fees/:country/:operator");
  const countryCode = params?.country?.toUpperCase();
  const operatorCode = params?.operator?.toUpperCase();
  const requestedOperation: TransactionType =
    new URLSearchParams(window.location.search).get("operation") === "WITHDRAWAL"
      ? "WITHDRAWAL"
      : "DEPOSIT";
  const [editingOperation, setEditingOperation] = useState<TransactionType>(requestedOperation);
  const [operationDrafts, setOperationDrafts] = useState<Record<TransactionType, OperationDraft> | null>(null);
  const [pendingDeactivation, setPendingDeactivation] = useState(false);
  const [pixPayDialogOpen, setPixPayDialogOpen] = useState(false);
  const [pixPayDrafts, setPixPayDrafts] = useState<Record<PixPayOperation, PixPayServiceDraft> | null>(null);

  const feesQuery = useQuery({
    queryKey: ["/api/admin/operator-fees"],
    queryFn: () => customFetch("/api/admin/operator-fees") as Promise<OperatorFeesResponse>,
    retry: 1,
  });

  const pixPayServicesQuery = useQuery({
    queryKey: ["/api/admin/pixpay/services"],
    queryFn: () => customFetch("/api/admin/pixpay/services") as Promise<PixPayServicesResponse>,
    retry: 1,
  });

  const row = feesQuery.data?.operators.find(
    (item) => item.country === countryCode && item.operator === operatorCode,
  );
  const pixPayCatalogCountry = pixPayServicesQuery.data?.documentedCatalog.find(
    (entry) => entry.country === countryCode,
  );
  const pixPayCatalogRoute = pixPayCatalogCountry?.operators.find(
    (entry) => entry.operator === operatorCode,
  );

  useEffect(() => {
    const response = pixPayServicesQuery.data;
    if (!response || !countryCode || !operatorCode) return;
    const getDraft = (type: PixPayOperation): PixPayServiceDraft => {
      const saved = response.services.find((service) =>
        service.operator.toUpperCase() === operatorCode &&
        service.type === type &&
        service.country?.toUpperCase() === countryCode,
      ) ?? response.services.find((service) =>
        service.operator.toUpperCase() === operatorCode &&
        service.type === type &&
        service.country === null,
      );
      const dashboardId = type === "DEPOSIT"
        ? pixPayCatalogRoute?.dashboardServiceIdDeposit
        : pixPayCatalogRoute?.dashboardServiceIdWithdrawal;
      const routeSupported = !pixPayCatalogRoute ||
        (pixPayCatalogRoute.flow !== undefined &&
          (pixPayCatalogRoute.flow !== "TWO_STEP" ||
            (countryCode === "GM" && operatorCode === "QMONEY" && type === "DEPOSIT")));
      return {
        serviceId: saved
          ? String(saved.service_id)
          : dashboardId ? String(dashboardId) : "",
        active: saved
          ? (saved.active === true || Number(saved.active) === 1) && routeSupported
          : false,
      };
    };
    setPixPayDrafts({
      DEPOSIT: getDraft("DEPOSIT"),
      WITHDRAWAL: getDraft("WITHDRAWAL"),
    });
  }, [countryCode, operatorCode, pixPayServicesQuery.data, pixPayCatalogRoute]);

  useEffect(() => {
    if (!row) return;
    setOperationDrafts({
      DEPOSIT: {
        provider: row.providerDeposit,
        providerFee: (row.providerFeeDeposit * 100).toFixed(4),
        yookMargin: (row.yookMarginDeposit * 100).toFixed(4),
      },
      WITHDRAWAL: {
        provider: row.providerWithdrawal,
        providerFee: (row.providerFeeWithdrawal * 100).toFixed(4),
        yookMargin: (row.yookMarginWithdrawal * 100).toFixed(4),
      },
    });
    setEditingOperation(requestedOperation);
  }, [row?.country, row?.operator]);

  const saveOperatorMutation = useMutation({
    mutationFn: (payload: {
      country: string;
      operator: string;
      provider: Provider;
      transactionType: TransactionType;
      providerFeePercent: number;
      yookMarginPercent: number;
    }) =>
      customFetch("/api/admin/operator-fees", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] });
      toast({
        title: "Grille mise à jour",
        description: `Les réglages de ${variables.transactionType === "DEPOSIT" ? "dépôt" : "retrait"} sont enregistrés.`,
      });
    },
    onError: () => toast({
      title: "Enregistrement impossible",
      description: "Vérifiez les valeurs et réessayez.",
      variant: "destructive",
    }),
  });

  const saveOperatorStatusMutation = useMutation({
    mutationFn: (enabled: boolean) =>
      customFetch("/api/admin/operator-status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country: countryCode, operator: operatorCode, enabled }),
      }),
    onSuccess: async (_result, enabled) => {
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] });
      setPendingDeactivation(false);
      toast({
        title: enabled ? "Opérateur activé" : "Opérateur désactivé",
        description: enabled
          ? "Les nouveaux dépôts et retraits sont de nouveau acceptés."
          : "Les nouveaux dépôts et retraits sont bloqués pour tous les comptes.",
      });
    },
    onError: () => toast({
      title: "Modification impossible",
      description: "Le statut de l’opérateur n’a pas pu être enregistré.",
      variant: "destructive",
    }),
  });

  const activeDraft = operationDrafts?.[editingOperation];
  const provider = activeDraft?.provider ?? "PIXPAY";
  const providerFee = activeDraft?.providerFee ?? "";
  const yookMargin = activeDraft?.yookMargin ?? "";
  const activeProviders = editingOperation === "DEPOSIT"
    ? row?.availableProvidersDeposit ?? []
    : row?.availableProvidersWithdrawal ?? [];
  const country = COUNTRIES.find((item) => item.code === countryCode);
  const title = row ? OPERATOR_LABELS[row.operator] ?? row.operator : operatorCode ?? "";

  const savePixPayServicesMutation = useMutation({
    mutationFn: async () => {
      if (!country || !row || !pixPayDrafts) {
        throw new Error("Pays ou IDs PixPay manquants.");
      }
      const requests = (["DEPOSIT", "WITHDRAWAL"] as const).map((type) => {
        const draft = pixPayDrafts[type];
        const serviceId = Number.parseInt(draft.serviceId, 10);
        if (draft.active && (!Number.isInteger(serviceId) || serviceId <= 0)) {
          throw new Error(`Saisissez un ID de service valide pour le ${type === "DEPOSIT" ? "dépôt" : "retrait"}.`);
        }
        return customFetch("/api/admin/pixpay/services", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            country: row.country,
            operator: row.operator,
            currency: country.currency,
            type,
            serviceId: Number.isInteger(serviceId) && serviceId > 0 ? serviceId : 0,
            active: draft.active,
            notes: pixPayCatalogRoute ? `PixPay ${pixPayCatalogRoute.flow ?? "flow pending"}` : "PixPay account service",
          }),
        });
      });
      await Promise.all(requests);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/admin/pixpay/services"] }),
        queryClient.invalidateQueries({ queryKey: ["available-operators"] }),
      ]);
      setPixPayDialogOpen(false);
      toast({ title: "Services PixPay enregistrés" });
    },
    onError: (error: unknown) => {
      const message =
        (error as { error?: { message?: string } })?.error?.message ??
        (error as { message?: string })?.message ??
        "Les IDs PixPay n’ont pas pu être enregistrés.";
      toast({ title: "Enregistrement impossible", description: message, variant: "destructive" });
    },
  });

  function updatePixPayDraft(type: PixPayOperation, patch: Partial<PixPayServiceDraft>) {
    setPixPayDrafts((current) => current
      ? { ...current, [type]: { ...current[type], ...patch } }
      : current);
  }

  function updateOperationDraft(patch: Partial<OperationDraft>) {
    setOperationDrafts((current) => current
      ? { ...current, [editingOperation]: { ...current[editingOperation], ...patch } }
      : current);
  }

  function selectOperationProvider(value: string) {
    if (!row) return;
    const selectedProvider = value as Provider;
    const rates = editingOperation === "DEPOSIT"
      ? row.providerFeesDeposit
      : row.providerFeesWithdrawal;
    const rate = rates[selectedProvider];
    setOperationDrafts((current) => current
      ? {
          ...current,
          [editingOperation]: {
            ...current[editingOperation],
            provider: selectedProvider,
            providerFee: Number.isFinite(rate)
              ? (rate * 100).toFixed(4)
              : current[editingOperation].providerFee,
          },
        }
      : current);
  }

  function saveOperatorFees() {
    if (!row || !activeDraft) return;
    const feeValue = numberFromPercent(activeDraft.providerFee);
    const marginValue = numberFromPercent(activeDraft.yookMargin);
    if (!Number.isFinite(feeValue) || feeValue < 0 || feeValue > 100 ||
        !Number.isFinite(marginValue) || marginValue < 0 || marginValue > 50) {
      toast({
        title: "Valeurs invalides",
        description: "Les frais fournisseur doivent être entre 0 et 100 %, et la marge entre 0 et 50 %.",
        variant: "destructive",
      });
      return;
    }
    saveOperatorMutation.mutate({
      country: row.country,
      operator: row.operator,
      provider: activeDraft.provider,
      transactionType: editingOperation,
      providerFeePercent: feeValue,
      yookMarginPercent: marginValue,
    });
  }

  const goBack = () => navigate("/admin/fees");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 p-1">
      <Button type="button" variant="ghost" className="-ml-3" onClick={goBack} data-testid="button-back-to-fees">
        <ArrowLeft className="mr-2 h-4 w-4" />
        Retour à la grille
      </Button>

      <header>
        <p className="text-sm font-medium text-muted-foreground">Grille des frais</p>
        <h1 className="mt-1 flex items-center gap-3 text-2xl font-bold">
          {operatorCode && <OperatorLogo operator={operatorCode} size="md" decorative />}
          <span>
            {country?.flag ? `${country.flag} ` : ""}{title}
            {country?.name ? ` · ${country.name}` : countryCode ? ` · ${countryCode}` : ""}
          </span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Configurez le fournisseur et les frais globaux de cet opérateur.
        </p>
      </header>

      <div className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
        Ces réglages s’appliquent aux comptes sans frais personnalisés. Les tarifs personnalisés restent prioritaires.
      </div>

      {feesQuery.isLoading ? (
        <Card className="flex min-h-32 items-center justify-center gap-2 p-6 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Chargement des réglages…
        </Card>
      ) : feesQuery.isError ? (
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <AlertTriangle className="h-6 w-6 text-destructive" />
          <p className="text-sm text-muted-foreground">Impossible de charger les réglages de cet opérateur.</p>
          <Button variant="outline" onClick={() => feesQuery.refetch()} data-testid="button-retry-fee-editor">
            <RotateCw className="mr-2 h-4 w-4" />
            Réessayer
          </Button>
        </Card>
      ) : !row ? (
        <Card className="space-y-4 p-6">
          <p className="text-sm text-muted-foreground">Cet opérateur n’existe pas dans la grille des frais.</p>
          <Button variant="outline" onClick={goBack}>Retour à la grille</Button>
        </Card>
      ) : (
        <Card className="space-y-5 p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="tablist" aria-label="Type d’opération à configurer">
            {([
              { value: "DEPOSIT", label: "Dépôt" },
              { value: "WITHDRAWAL", label: "Retrait" },
            ] as const).map((operation) => (
              <Button
                key={operation.value}
                type="button"
                role="tab"
                aria-selected={editingOperation === operation.value}
                variant={editingOperation === operation.value ? "default" : "ghost"}
                className="min-w-0 whitespace-nowrap px-2 text-xs sm:text-sm"
                onClick={() => setEditingOperation(operation.value)}
                data-testid={`tab-fees-${operation.value.toLowerCase()}`}
              >
                {operation.label}
              </Button>
            ))}
          </div>

          {!operationDrafts ? (
            <div className="flex min-h-24 items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Préparation des réglages…
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{row.enabled ? "Opérateur activé" : "Opérateur désactivé"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {row.enabled
                      ? "Les dépôts et retraits sont disponibles pour tous les comptes."
                      : "Les nouveaux dépôts et retraits sont bloqués."}
                  </p>
                </div>
                <Switch
                  checked={row.enabled}
                  disabled={saveOperatorStatusMutation.isPending}
                  aria-label={`${row.enabled ? "Désactiver" : "Activer"} ${title}`}
                  data-testid="switch-operator-enabled"
                  onCheckedChange={(enabled) => {
                    if (!enabled) setPendingDeactivation(true);
                    else saveOperatorStatusMutation.mutate(true);
                  }}
                />
              </div>

              <label className="block space-y-2">
                <span className="text-sm font-medium">Fournisseur de paiement</span>
                <Select value={provider} onValueChange={selectOperationProvider}>
                  <SelectTrigger className="h-11" data-testid="select-payment-provider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROVIDERS.map((item) => {
                      const available = activeProviders.includes(item.value);
                      const accountPeNotReady = item.value === "ACCOUNTPE" && !(
                        editingOperation === "DEPOSIT"
                          ? feesQuery.data?.accountPePayinConfigured
                          : feesQuery.data?.accountPePayoutConfigured
                      );
                      const paydunyaNotReady = item.value === "PAYDUNYA" && !(
                        editingOperation === "DEPOSIT"
                          ? feesQuery.data?.paydunyaDepositConfigured
                          : feesQuery.data?.paydunyaWithdrawalConfigured
                      );
                      const meSombNotReady = item.value === "MESOMB" && !feesQuery.data?.mesombConfigured;
                      const afribaPayNotReady = item.value === "AFRIBAPAY" && !(
                        editingOperation === "DEPOSIT"
                          ? feesQuery.data?.afribaPayDepositConfigured
                          : feesQuery.data?.afribaPayWithdrawalConfigured
                      );
                      const unavailableLabel = item.value === "PAYDUNYA"
                        ? editingOperation === "DEPOSIT"
                          ? " · route de dépôt non disponible"
                          : " · route de retrait non disponible"
                        : item.value === "MESOMB"
                          ? " · route non disponible"
                          : item.value === "AFRIBAPAY"
                            ? " · route non disponible"
                          : " · service non actif";
                      return (
                        <SelectItem
                          key={item.value}
                          value={item.value}
                          disabled={accountPeNotReady || paydunyaNotReady || meSombNotReady || afribaPayNotReady || !available}
                        >
                          {item.label}{accountPeNotReady || paydunyaNotReady || meSombNotReady || afribaPayNotReady ? " · configuration requise" : available ? "" : unavailableLabel}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {!(editingOperation === "DEPOSIT"
                  ? feesQuery.data?.paydunyaDepositConfigured
                  : feesQuery.data?.paydunyaWithdrawalConfigured) && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    PayDunya requiert PAYDUNYA_MASTER_KEY, PAYDUNYA_PRIVATE_KEY, PAYDUNYA_TOKEN et PAYDUNYA_MODE=live. Ajoutez aussi PAYDUNYA_PUBLIC_KEY dans l’environnement de l’API, via hPanel Hostinger en production.
                  </span>
                )}
                {!activeProviders.includes(provider) && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    {provider === "PAYDUNYA" && (editingOperation === "DEPOSIT"
                      ? feesQuery.data?.paydunyaDepositConfigured
                      : feesQuery.data?.paydunyaWithdrawalConfigured)
                      ? `PayDunya ne documente pas cette route de ${editingOperation === "DEPOSIT" ? "dépôt" : "retrait"} pour cet opérateur et ce pays.`
                      : "Aucun mapping actif n’est enregistré pour ce fournisseur et cette opération. Choisissez un fournisseur disponible."}
                  </span>
                )}
                {provider === "MESOMB" && !feesQuery.data?.mesombConfigured && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    MeSomb requiert MESOMB_APPLICATION_KEY, MESOMB_ACCESS_KEY et MESOMB_SECRET_KEY dans l’environnement de l’API.
                  </span>
                )}
                {provider === "AFRIBAPAY" && !(
                  editingOperation === "DEPOSIT"
                    ? feesQuery.data?.afribaPayDepositConfigured
                    : feesQuery.data?.afribaPayWithdrawalConfigured
                ) && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    Afribapay requiert ses identifiants, les URL HTTPS de production et l’URL de webhook configurées dans l’environnement sécurisé de l’API.
                  </span>
                )}
                {provider === "ACCOUNTPE" && activeProviders.includes("ACCOUNTPE") && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    Route configurée depuis la liste vérifiée. La connexion de production à AccountPe reste à confirmer.
                  </span>
                )}
                {provider === "PAYDUNYA" && activeProviders.includes("PAYDUNYA") && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    {editingOperation === "DEPOSIT"
                      ? "SoftPay traite le paiement par API sur YookPay. Certains opérateurs demandent une confirmation dans leur application ou un QR code; la méthode doit être activée sur le compte PayDunya."
                      : "Retraits PayDunya disponibles sur les routes documentées, dont MTN Cameroun en XAF; montant entier requis."}
                  </span>
                )}
                {provider === "MESOMB" && activeProviders.includes("MESOMB") && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    Les dépôts et retraits MeSomb sont traités directement par API, puis confirmés par webhook ou vérification de statut.
                  </span>
                )}
                {provider === "AFRIBAPAY" && activeProviders.includes("AFRIBAPAY") && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    Tous les opérateurs du catalogue Afribapay sont proposés en retrait; le fournisseur confirme le résultat de chaque demande.
                  </span>
                )}
              </label>

              <div className="rounded-xl border border-dashed px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">Services PixPay</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Configurez les IDs de dépôt et de retrait avant de sélectionner PixPay.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pixPayServicesQuery.isLoading || !country}
                    onClick={() => setPixPayDialogOpen(true)}
                    data-testid="button-configure-pixpay-services"
                  >
                    Configurer les IDs
                  </Button>
                </div>
              </div>

              <label className="block space-y-2">
                <span className="text-sm font-medium">Frais du fournisseur (%)</span>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.0001"
                  value={providerFee}
                  data-testid="input-provider-fee"
                  onChange={(event) => updateOperationDraft({ providerFee: event.target.value })}
                />
                <span className="block text-xs text-muted-foreground">
                  Tarif global appliqué à tous les comptes qui utilisent ce fournisseur pour cette route.
                </span>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium">Marge YookPay (%)</span>
                <Input
                  type="number"
                  min="0"
                  max="50"
                  step="0.0001"
                  value={yookMargin}
                  data-testid="input-yookpay-margin"
                  onChange={(event) => updateOperationDraft({ yookMargin: event.target.value })}
                />
              </label>

              <div className="flex items-center justify-between rounded-xl bg-muted/50 px-4 py-4">
                <span className="text-sm text-muted-foreground">Total facturé au client</span>
                <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400" data-testid="text-total-fee">
                  {getRowTotal(numberFromPercent(providerFee) / 100 || 0, numberFromPercent(yookMargin) / 100 || 0)}
                </span>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" onClick={goBack} data-testid="button-cancel-fee-editor">
                  Retour à la grille
                </Button>
                <Button
                  type="button"
                  onClick={saveOperatorFees}
                  disabled={saveOperatorMutation.isPending || saveOperatorStatusMutation.isPending}
                  data-testid="button-save-fee-editor"
                >
                  {saveOperatorMutation.isPending
                    ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    : <Check className="mr-2 h-4 w-4" />}
                  Enregistrer les frais
                </Button>
              </div>
            </>
          )}
        </Card>
      )}

      <Dialog open={pixPayDialogOpen} onOpenChange={setPixPayDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>IDs PixPay · {title} · {countryCode}</DialogTitle>
            <DialogDescription>
              {pixPayServicesQuery.data?.environment === "production"
                ? "Les IDs transmis depuis votre dashboard sont préremplis. Ils restent inactifs jusqu’à activation explicite."
                : "PixPay est désactivé tant que PIXPAY_ENV ne vaut pas exactement production sur le serveur."}
            </DialogDescription>
          </DialogHeader>

          {!pixPayDrafts ? (
            <div className="flex min-h-24 items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Chargement des services PixPay…
            </div>
          ) : (
            <div className="space-y-4">
              {(["DEPOSIT", "WITHDRAWAL"] as const).map((type) => {
                const dashboardId = type === "DEPOSIT"
                  ? pixPayCatalogRoute?.dashboardServiceIdDeposit
                  : pixPayCatalogRoute?.dashboardServiceIdWithdrawal;
                const routeSupported = !pixPayCatalogRoute ||
                  (pixPayCatalogRoute.flow !== undefined &&
                    (pixPayCatalogRoute.flow !== "TWO_STEP" ||
                      (countryCode === "GM" && operatorCode === "QMONEY" && type === "DEPOSIT")));
                const label = type === "DEPOSIT" ? "Dépôt · cashout" : "Retrait · cashin";
                return (
                  <div key={type} className="space-y-3 rounded-xl border p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium">{label}</p>
                        {!routeSupported && (
                          <p className="text-xs text-amber-700 dark:text-amber-400">
                            {pixPayCatalogRoute?.flow
                              ? "Flux bloqué : endpoint de confirmation manquant."
                              : "Flux PixPay non documenté : activation désactivée."}
                          </p>
                        )}
                        {dashboardId && (
                          <p className="text-xs text-muted-foreground">
                            ID du dashboard fourni : {dashboardId}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span>
                          {pixPayServicesQuery.data?.environment !== "production"
                            ? "Bloqué"
                            : pixPayDrafts[type].active ? "Actif" : "Inactif"}
                        </span>
                        <Switch
                          checked={pixPayServicesQuery.data?.environment === "production" && pixPayDrafts[type].active}
                          onCheckedChange={(active) => updatePixPayDraft(type, { active })}
                          disabled={!routeSupported || pixPayServicesQuery.data?.environment !== "production"}
                          aria-label={`${pixPayDrafts[type].active ? "Désactiver" : "Activer"} ${label}`}
                        />
                      </div>
                    </div>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={pixPayDrafts[type].serviceId}
                      onChange={(event) => updatePixPayDraft(type, { serviceId: event.target.value })}
                      placeholder="ID attribué par PixPay"
                      disabled={!routeSupported}
                      aria-label={`ID PixPay pour ${label}`}
                    />
                  </div>
                );
              })}
              {pixPayCatalogRoute && (
                <p className="text-xs text-muted-foreground">
                  Flux : {pixPayCatalogRoute.flow ?? "à confirmer"} · devise : {pixPayCatalogCountry?.currency ?? country?.currency}
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPixPayDialogOpen(false)}
              disabled={savePixPayServicesMutation.isPending}
            >
              Annuler
            </Button>
            <Button
              type="button"
              onClick={() => savePixPayServicesMutation.mutate()}
              disabled={!pixPayDrafts || savePixPayServicesMutation.isPending}
            >
              {savePixPayServicesMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enregistrer les IDs
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pendingDeactivation} onOpenChange={(open) => !open && setPendingDeactivation(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Désactiver cet opérateur ?</DialogTitle>
            <DialogDescription>
              {title} ({countryCode}) sera bloqué pour les nouveaux dépôts et retraits de tous les comptes. Les transactions déjà en cours ne seront pas annulées.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDeactivation(false)} disabled={saveOperatorStatusMutation.isPending}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={saveOperatorStatusMutation.isPending}
              onClick={() => saveOperatorStatusMutation.mutate(false)}
            >
              {saveOperatorStatusMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Désactiver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
