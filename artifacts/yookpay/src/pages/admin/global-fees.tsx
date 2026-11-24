import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Pencil,
  RotateCw,
  Save,
  X,
  Zap,
} from "lucide-react";
import { customFetch } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";

type Provider = "PIXPAY" | "MAVIANCE" | "PAWAPAY" | "ACCOUNTPE";
type TransactionType = "DEPOSIT" | "WITHDRAWAL";

interface OperationDraft {
  provider: Provider;
  providerFee: string;
  yookMargin: string;
}

interface OperatorFee {
  country: string;
  operator: string;
  provider: Provider;
  providerDeposit: Provider;
  providerWithdrawal: Provider;
  providerMatchesBothRoutes: boolean;
  providerIsPayinOnly: boolean;
  availableProvidersDeposit: Provider[];
  availableProvidersWithdrawal: Provider[];
  providerFeeDeposit: number;
  providerFeeWithdrawal: number;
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
}

const PROVIDERS: { value: Provider; label: string }[] = [
  { value: "PIXPAY", label: "PixPay" },
  { value: "MAVIANCE", label: "Maviance" },
  { value: "PAWAPAY", label: "pawaPay" },
  { value: "ACCOUNTPE", label: "AccountPe · Mobile Money" },
];

const PROVIDER_LABELS: Record<Provider, string> = {
  PIXPAY: "PixPay",
  MAVIANCE: "Maviance",
  PAWAPAY: "pawaPay",
  ACCOUNTPE: "AccountPe",
};

const CRYPTO_FEES = [
  { operation: "Dépôt USDT (blockchain)", fee: "Frais réseau Tron" },
  { operation: "Échange USDT → Mobile Money", fee: "Taux admin configurable" },
];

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
  const [expandedCountry, setExpandedCountry] = useState("BJ");
  const [editingRow, setEditingRow] = useState<OperatorFee | null>(null);
  const [editingOperation, setEditingOperation] = useState<TransactionType>("DEPOSIT");
  const [operationDrafts, setOperationDrafts] = useState<Record<TransactionType, OperationDraft> | null>(null);
  const [pendingDeactivation, setPendingDeactivation] = useState<OperatorFee | null>(null);
  const [defaultMarginDraft, setDefaultMarginDraft] = useState("2.50");

  const feesQuery = useQuery({
    queryKey: ["/api/admin/operator-fees"],
    queryFn: () => customFetch("/api/admin/operator-fees") as Promise<OperatorFeesResponse>,
    retry: 1,
  });

  useEffect(() => {
    if (feesQuery.data) {
      setDefaultMarginDraft((feesQuery.data.defaultMargin * 100).toFixed(2));
    }
  }, [feesQuery.data]);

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

  const saveOperatorStatusMutation = useMutation({
    mutationFn: (payload: { country: string; operator: string; enabled: boolean }) =>
      customFetch("/api/admin/operator-status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/operator-fees"] });
      setEditingRow((current) =>
        current &&
        current.country === variables.country &&
        current.operator === variables.operator
          ? { ...current, enabled: variables.enabled }
          : current,
      );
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

  const feeRows = feesQuery.data?.operators ?? [];
  const activeDraft = operationDrafts?.[editingOperation];
  const provider = activeDraft?.provider ?? "PIXPAY";
  const providerFee = activeDraft?.providerFee ?? "";
  const yookMargin = activeDraft?.yookMargin ?? "";
  const activeProviders = editingOperation === "DEPOSIT"
    ? editingRow?.availableProvidersDeposit ?? []
    : editingRow?.availableProvidersWithdrawal ?? [];
  const groups = useMemo(
    () =>
      COUNTRIES.map((country) => ({
        ...country,
        rows: feeRows.filter((row) => row.country === country.code),
      })).filter((country) => country.rows.length > 0),
    [feeRows],
  );

  function startEditing(row: OperatorFee) {
    setEditingRow(row);
    setEditingOperation("DEPOSIT");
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
  }

  function saveOperatorFees() {
    if (!editingRow) return;
    const draft = operationDrafts?.[editingOperation];
    if (!draft) return;
    const feeValue = numberFromPercent(providerFee);
    const marginValue = numberFromPercent(yookMargin);
    if (!Number.isFinite(feeValue) || feeValue < 0 || feeValue > 100 ||
        !Number.isFinite(marginValue) || marginValue < 0 || marginValue > 50) {
      toast({
        title: "Valeurs invalides",
        description: "Le frais fournisseur doit être entre 0 et 100 %, et la marge entre 0 et 50 %.",
        variant: "destructive",
      });
      return;
    }
    saveOperatorMutation.mutate({
      country: editingRow.country,
      operator: editingRow.operator,
      provider: draft.provider,
      transactionType: editingOperation,
      providerFeePercent: feeValue,
      yookMarginPercent: marginValue,
    });
  }

  function updateOperationDraft(patch: Partial<OperationDraft>) {
    setOperationDrafts((current) => current
      ? { ...current, [editingOperation]: { ...current[editingOperation], ...patch } }
      : current);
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
      <header>
        <h1 className="text-2xl font-bold">Grille des frais</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choisissez le fournisseur et les frais globaux pour chaque opérateur.
        </p>
      </header>

      <div className="rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
        Ces réglages s’appliquent à tous les comptes. Les frais personnalisés d’un compte restent prioritaires et ne sont pas modifiés.
      </div>

      {feesQuery.isLoading ? (
        <Card className="flex min-h-32 items-center justify-center gap-2 p-6 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Chargement de la grille…
        </Card>
      ) : feesQuery.isError ? (
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <AlertTriangle className="h-6 w-6 text-destructive" />
          <p className="text-sm text-muted-foreground">Impossible de charger la grille des frais.</p>
          <Button variant="outline" onClick={() => feesQuery.refetch()}>
            <RotateCw className="mr-2 h-4 w-4" />
            Réessayer
          </Button>
        </Card>
      ) : (
        <section className="space-y-3" aria-label="Frais globaux par pays">
          {groups.map((country) => {
            const isExpanded = expandedCountry === country.code;
            const activeRows = country.rows.filter((row) => row.enabled);
            const providerCounts = activeRows.reduce<Partial<Record<Provider, number>>>((counts, row) => {
              counts[row.provider] = (counts[row.provider] ?? 0) + 1;
              return counts;
            }, {});

            return (
              <Card key={country.code} className="overflow-hidden">
                <button
                  type="button"
                  className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/40"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedCountry(isExpanded ? "" : country.code)}
                >
                  <span className="text-xl" aria-hidden="true">{country.flag}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{country.name}</span>
                      <Badge variant="outline">{country.code}</Badge>
                      <Badge variant="secondary">{country.currency}</Badge>
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {Object.entries(providerCounts).map(([key, count]) => (
                        <Badge key={key} variant="outline" className="gap-1 py-0 text-[11px] font-normal">
                          <Zap className="h-3 w-3" />
                          {count} {PROVIDER_LABELS[key as Provider]}
                        </Badge>
                      ))}
                      <span className="self-center text-xs text-muted-foreground">
                        {activeRows.length}/{country.rows.length} actif{activeRows.length === 1 ? "" : "s"}
                      </span>
                    </span>
                  </span>
                  {isExpanded
                    ? <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground" />
                    : <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
                </button>

                {isExpanded && (
                  <div className="divide-y border-t">
                    {country.rows.map((row) => {
                      const hasDifferentDefaults =
                        row.providerFeeDeposit !== row.providerFeeWithdrawal ||
                        row.yookMarginDeposit !== row.yookMarginWithdrawal;
                      return (
                        <div
                          key={`${row.country}:${row.operator}`}
                          className={`flex items-start gap-3 px-4 py-4 ${row.enabled ? "" : "bg-muted/30"}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">
                                {OPERATOR_LABELS[row.operator] ?? row.operator}
                              </span>
                              {row.providerMatchesBothRoutes ? (
                                <Badge className="gap-1 border border-primary/20 bg-primary/10 text-primary-ink">
                                  <Zap className="h-3 w-3" />
                                  {PROVIDER_LABELS[row.providerDeposit]}
                                </Badge>
                              ) : (
                                <>
                                  <Badge variant="outline" className="gap-1 text-[11px]">
                                    <Zap className="h-3 w-3" />
                                    Dépôt · {PROVIDER_LABELS[row.providerDeposit]}
                                  </Badge>
                                  <Badge variant="outline" className="gap-1 text-[11px]">
                                    <Zap className="h-3 w-3" />
                                    Retrait · {PROVIDER_LABELS[row.providerWithdrawal]}
                                  </Badge>
                                </>
                              )}
                              {row.isCustomized && (
                                <Badge variant="outline" className="text-[10px]">Configuré</Badge>
                              )}
                              {!row.enabled && (
                                <Badge variant="secondary" className="text-[10px]">Désactivé</Badge>
                              )}
                            </div>
                            {!row.providerMatchesBothRoutes && (
                              <p className="mt-2 flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                {row.providerIsPayinOnly
                                  ? "AccountPe traite les dépôts uniquement; le fournisseur de retrait reste inchangé."
                                  : "Dépôt et retrait ont actuellement des fournisseurs différents."}
                              </p>
                            )}
                            <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                              {hasDifferentDefaults ? (
                                <>
                                  <p>Dépôt : fournisseur {percent(row.providerFeeDeposit)} + marge {percent(row.yookMarginDeposit)} = <span className="font-semibold text-emerald-700 dark:text-emerald-400">{getRowTotal(row.providerFeeDeposit, row.yookMarginDeposit)}</span></p>
                                  <p>Retrait : fournisseur {percent(row.providerFeeWithdrawal)} + marge {percent(row.yookMarginWithdrawal)} = <span className="font-semibold text-emerald-700 dark:text-emerald-400">{getRowTotal(row.providerFeeWithdrawal, row.yookMarginWithdrawal)}</span></p>
                                </>
                              ) : (
                                <p>
                                  Frais fournisseur : {percent(row.providerFeeDeposit)}
                                  <span className="px-1.5">+</span>
                                  Marge YookPay : {percent(row.yookMarginDeposit)}
                                  <span className="px-1.5">=</span>
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                    {getRowTotal(row.providerFeeDeposit, row.yookMarginDeposit)}
                                  </span>
                                </p>
                              )}
                            </div>
                          </div>
                          <Switch
                            checked={row.enabled}
                            disabled={saveOperatorStatusMutation.isPending}
                            aria-label={`${row.enabled ? "Désactiver" : "Activer"} ${OPERATOR_LABELS[row.operator] ?? row.operator}`}
                            onCheckedChange={(enabled) => {
                              if (!enabled) setPendingDeactivation(row);
                              else saveOperatorStatusMutation.mutate({
                                country: row.country,
                                operator: row.operator,
                                enabled: true,
                              });
                            }}
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            className="shrink-0"
                            aria-label={`Modifier les frais ${OPERATOR_LABELS[row.operator] ?? row.operator}`}
                            onClick={() => startEditing(row)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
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

      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-lg" aria-hidden="true">💎</span>
          <h2 className="font-semibold">USDT (Crypto TRC-20)</h2>
          <Badge variant="secondary" className="ml-auto">IziChangePay</Badge>
        </div>
        <p className="mb-3 text-sm text-muted-foreground">
          Dépôts et retraits USDT. Le taux d’échange se règle dans la page Échanges USDT.
        </p>
        <div className="divide-y rounded-lg border">
          {CRYPTO_FEES.map((row) => (
            <div key={row.operation} className="flex flex-wrap justify-between gap-2 px-3 py-2.5 text-sm">
              <span>{row.operation}</span>
              <span className="text-muted-foreground">{row.fee}</span>
            </div>
          ))}
        </div>
      </Card>

      <Dialog open={!!editingRow} onOpenChange={(open) => !open && setEditingRow(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Modifier les frais : {editingRow ? (OPERATOR_LABELS[editingRow.operator] ?? editingRow.operator) : ""}
              {editingRow ? ` (${COUNTRIES.find((item) => item.code === editingRow.country)?.flag ?? ""} ${COUNTRIES.find((item) => item.code === editingRow.country)?.name ?? editingRow.country})` : ""}
            </DialogTitle>
            <DialogDescription>
              {provider === "ACCOUNTPE"
                ? `Réglez AccountPe et les frais du ${editingOperation === "DEPOSIT" ? "dépôt" : "retrait"} pour les comptes sans frais personnalisés.`
                : `Le fournisseur et ces taux s’appliquent uniquement aux ${editingOperation === "DEPOSIT" ? "dépôts" : "retraits"} des comptes sans frais personnalisés.`}
            </DialogDescription>
          </DialogHeader>

          {editingRow && (
            <div className="space-y-4 py-2">
              <div
                className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
                role="tablist"
                aria-label="Type d’opération à configurer"
              >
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
                    onClick={() => setEditingOperation(operation.value)}
                    data-testid={`tab-fees-${operation.value.toLowerCase()}`}
                  >
                    {operation.label}
                  </Button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
                <div>
                  <p className="text-sm font-medium">
                    {editingRow.enabled ? "Opérateur activé" : "Opérateur désactivé"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {editingRow.enabled
                      ? "Les dépôts et retraits sont disponibles pour tous les comptes."
                      : "Les nouveaux dépôts et retraits sont bloqués."}
                  </p>
                </div>
                <Switch
                  checked={editingRow.enabled}
                  disabled={saveOperatorStatusMutation.isPending}
                  aria-label={`${editingRow.enabled ? "Désactiver" : "Activer"} ${OPERATOR_LABELS[editingRow.operator] ?? editingRow.operator}`}
                  onCheckedChange={(enabled) => {
                    if (!enabled) setPendingDeactivation(editingRow);
                    else saveOperatorStatusMutation.mutate({
                      country: editingRow.country,
                      operator: editingRow.operator,
                      enabled: true,
                    });
                  }}
                />
              </div>

              <label className="block space-y-2">
                <span className="text-sm font-medium">Fournisseur de paiement</span>
                <Select value={provider} onValueChange={(value) => updateOperationDraft({ provider: value as Provider })}>
                  <SelectTrigger className="h-11">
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
                      return (
                        <SelectItem
                          key={item.value}
                          value={item.value}
                          disabled={accountPeNotReady || (item.value === "ACCOUNTPE" && !available)}
                        >
                          {item.label}{accountPeNotReady ? " · configuration requise" : available ? "" : " · service non actif"}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {!activeProviders.includes(provider) && (
                  <span className="block text-xs text-amber-700 dark:text-amber-400">
                    Aucun service actif n’a été trouvé pour ce fournisseur et cette opération.
                  </span>
                )}
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium">Frais du fournisseur (%)</span>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.0001"
                  value={providerFee}
                  onChange={(event) => updateOperationDraft({ providerFee: event.target.value })}
                />
                <span className="block text-xs text-muted-foreground">Frais prélevés par le fournisseur sur la transaction.</span>
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-medium">Marge YookPay (%)</span>
                <Input
                  type="number"
                  min="0"
                  max="50"
                  step="0.0001"
                  value={yookMargin}
                  onChange={(event) => updateOperationDraft({ yookMargin: event.target.value })}
                />
              </label>

              <div className="flex items-center justify-between rounded-lg bg-muted/50 px-4 py-3">
                <span className="text-sm text-muted-foreground">Total facturé au client</span>
                <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400">
                  {getRowTotal(numberFromPercent(providerFee) / 100 || 0, numberFromPercent(yookMargin) / 100 || 0)}
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingRow(null)}
              disabled={saveOperatorMutation.isPending || saveOperatorStatusMutation.isPending}
            >
              <X className="mr-2 h-4 w-4" />
              Annuler
            </Button>
            <Button
              onClick={saveOperatorFees}
              disabled={saveOperatorMutation.isPending || saveOperatorStatusMutation.isPending || !editingRow}
            >
              {saveOperatorMutation.isPending
                ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                : <Check className="mr-2 h-4 w-4" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
    </div>
  );
}
