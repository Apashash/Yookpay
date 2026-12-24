import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  customFetch,
  getGetAdminUserDetailQueryKey,
  getGetAdminUserOperatorFeesQueryKey,
  useGetAdminUserDetail,
  useGetAdminUserOperatorFees,
} from "@workspace/api-client-react";
import { Link, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { DeleteUserDialog } from "@/components/admin/delete-user-dialog";
import { WalletBalanceEditor } from "@/components/admin/wallet-balance-editor";
import { KycDocumentActions } from "@/components/admin/kyc-document-actions";
import { OperatorLogo } from "@/components/operator-logo";
import { COUNTRIES, OPERATOR_LABELS } from "@/lib/countries";
import {
  ArrowLeft, CheckCircle2, XCircle, Clock, ShieldCheck,
  Pencil, RotateCcw, Check, X, Star, Ban, Unlock, Wallet, ChevronDown,
  Save, Loader2, RefreshCw, FileText,
} from "lucide-react";

interface RateCell {
  rate: number;
  isCustom: boolean;
  source: "default" | "global" | "specific";
  feeId: number | null;
}

interface OperatorRow {
  name: string;
  deposit: RateCell;
  withdrawal: RateCell;
  transfer: RateCell;
}

interface CountryFeeTable {
  currency: string;
  operators: OperatorRow[];
}

interface EffectiveRate {
  transactionType: "DEPOSIT" | "WITHDRAWAL" | "TRANSFER";
  rate: number;
  isCustom: boolean;
  feeId: number | null;
}

interface UserDetail {
  user: { id: number; email: string; name: string; phone: string | null; country: string | null; role: string; status: string; createdAt: string };
  wallets: Array<{ id: number; currency: string; balance: string; country: string }>;
  effectiveRates: EffectiveRate[];
  fullFeeTable: Record<string, CountryFeeTable>;
  fees: Array<{ id: number; country: string; operator: string; transactionType: string; rate: string; minFee: number; maxFee: number | null }>;
  kycDocuments: Array<{ id: number; type: string; status: string; fileName: string | null; notes: string | null; createdAt: string }>;
  recentTransactions: Array<{ id: number; type: string; amount: string; currency: string; status: string; createdAt: string }>;
  kycStatus: string;
  kybStatus: string;
  feeCatalogAvailable: boolean;
}

interface VerificationUpdate {
  success: boolean;
  kycStatus: string;
  kybStatus: string;
}

const isVerificationApproved = (status: string | null | undefined) =>
  status === "APPROVED" || status === "VERIFIED";

const BUSINESS_DOCUMENT_TYPES = [
  "KYB_STATUTS",
  "KYB_RCCM",
  "KYB_NIU",
  "KYB_PLAN_LOC",
  "KYB_CONTRACT",
  "KYB_DECLARATION",
  "KYB_CREATION_CERTIFICATE",
] as const;

const BUSINESS_DOCUMENT_LABELS: Record<(typeof BUSINESS_DOCUMENT_TYPES)[number], string> = {
  KYB_STATUTS: "Statuts de l’entreprise",
  KYB_RCCM: "RCCM",
  KYB_NIU: "NIU",
  KYB_PLAN_LOC: "Plan de localisation",
  KYB_CONTRACT: "Contrat YookPay",
  KYB_DECLARATION: "Déclaration sur l’honneur",
  KYB_CREATION_CERTIFICATE: "Attestation de création d’entreprise",
};

const DOC_LABELS: Record<string, string> = {
  CNI: "CNI", PASSEPORT: "Passeport", RCCM: "RCCM", JUSTIF_DOMICILE: "Justif. Domicile", PHOTO_SELFIE: "Selfie",
};

const TX_LABELS: Record<string, string> = {
  DEPOSIT: "Dépôt", WITHDRAWAL: "Retrait", TRANSFER: "Transfert",
};

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function getFlag(code: string | null) {
  return COUNTRIES.find((c) => c.code === code)?.flag ?? "🌍";
}

function parseWalletBalance(balance: string) {
  const amount = Number(balance);
  return Number.isFinite(amount) ? amount : 0;
}

function formatPercentInputValue(rate: number | null | undefined) {
  if (rate === null || rate === undefined || !Number.isFinite(rate)) return "";
  return String(Number((rate * 100).toFixed(2)));
}

function parsePercentInputValue(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(",", ".");
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(normalized)) return undefined;
  const percent = Number(normalized);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) return undefined;
  return percent / 100;
}

// Inline editable rate cell for the full table
function EditableCell({
  cell,
  userId,
  country,
  operator,
  txType,
  onSaved,
}: {
  cell: RateCell;
  userId: number;
  country: string;
  operator: string;
  txType: "DEPOSIT" | "WITHDRAWAL" | "TRANSFER";
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(formatPercentInputValue(cell.rate));
  const { toast } = useToast();

  const saveMutation = useMutation({
    mutationFn: () => {
      const rate = parsePercentInputValue(value);
      if (rate === undefined) {
        throw new Error("Saisissez un taux valide entre 0 et 100 %.");
      }
      if (rate === null) {
        return cell.feeId
          ? customFetch(`/api/admin/users/${userId}/fees/${cell.feeId}`, { method: "DELETE" })
          : Promise.resolve({ success: true });
      }
      return customFetch(`/api/admin/users/${userId}/fees`, {
        method: "PUT",
        body: JSON.stringify({
          country,
          operator,
          transactionType: txType,
          rate,
          minFee: 0,
          maxFee: null,
        }),
      });
    },
    onSuccess: () => {
      toast({ title: value.trim() ? "Taux mis à jour" : "Taux réinitialisé" });
      setEditing(false);
      onSaved();
    },
    onError: () => toast({ title: "Erreur", variant: "destructive" }),
  });

  const resetMutation = useMutation({
    mutationFn: () =>
      customFetch(`/api/admin/users/${userId}/fees/${cell.feeId}`, { method: "DELETE" }),
    onSuccess: () => {
      toast({ title: "Taux réinitialisé" });
      onSaved();
    },
    onError: () => toast({ title: "Erreur", variant: "destructive" }),
  });

  if (editing) {
    return (
      <div className="flex items-center gap-1 justify-end">
        <div className="relative">
          <Input
            type="text"
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-20 pr-5 text-xs h-7 text-right"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") saveMutation.mutate();
              if (e.key === "Escape") { setEditing(false); setValue(formatPercentInputValue(cell.rate)); }
            }}
          />
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs">%</span>
        </div>
        <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
          <Check className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground" onClick={() => { setEditing(false); setValue(formatPercentInputValue(cell.rate)); }}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <span className={`text-sm font-semibold tabular-nums ${cell.source === "specific" ? "text-amber-600" : cell.source === "global" ? "text-primary-ink" : "text-foreground"}`}>
        {(cell.rate * 100).toFixed(2)}%
      </span>
      {cell.source === "specific" && <Star className="h-2.5 w-2.5 text-amber-500 fill-amber-400 flex-shrink-0" />}
      <div className="flex items-center gap-0.5">
        <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground hover:text-foreground"
          onClick={() => { setValue(formatPercentInputValue(cell.rate)); setEditing(true); }}>
          <Pencil className="h-3 w-3" />
        </Button>
        {cell.source === "specific" && cell.feeId && (
          <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground hover:text-amber-600"
            onClick={() => resetMutation.mutate()} disabled={resetMutation.isPending}>
            <RotateCcw className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  );
}

// ─── Country metadata ──────────────────────────────────────────────────────────
const COUNTRY_GROUPS: Array<{
  currency: string;
  label: string;
  flag: string;
  countries: Array<{ code: string; name: string; operators: string[] }>;
}> = [
  {
    currency: "XAF", label: "Afrique Centrale (XAF)", flag: "🌍",
    countries: [
      { code: "CM", name: "Cameroun",     operators: ["MTN", "ORANGE"] },
      { code: "CG", name: "Congo",        operators: ["MTN", "AIRTEL"] },
      { code: "GA", name: "Gabon",        operators: ["AIRTEL", "MTN"] },
    ],
  },
  {
    currency: "XOF", label: "Afrique de l'Ouest (XOF)", flag: "🌍",
    countries: [
      { code: "CI", name: "Côte d'Ivoire", operators: ["MTN", "ORANGE", "MOOV", "WAVE"] },
      { code: "SN", name: "Sénégal",       operators: ["ORANGE", "FREE", "WAVE"] },
      { code: "BF", name: "Burkina Faso",  operators: ["ORANGE", "MOOV"] },
      { code: "BJ", name: "Bénin",         operators: ["MTN", "MOOV"] },
      { code: "GM", name: "Gambie",         operators: ["AFRICELL", "QMONEY"] },
      { code: "GN", name: "Guinée",         operators: ["MTN", "ORANGE", "CELLCOM"] },
      { code: "ML", name: "Mali",           operators: ["ORANGE", "MOOV"] },
      { code: "TG", name: "Togo",           operators: ["TOGOCEL", "MOOV"] },
    ],
  },
  {
    currency: "CDF", label: "RD Congo (CDF)", flag: "🇨🇩",
    countries: [
      { code: "CD", name: "RD Congo", operators: ["VODACOM", "AIRTEL", "ORANGE", "AFRICELL"] },
    ],
  },
];

interface OpFeeRow {
  country: string;
  countryName?: string;
  countryFlag?: string | null;
  operator: string;
  operatorName?: string;
  pixpayDeposit: number;
  pixpayWithdrawal: number;
  marginDeposit: number;
  marginWithdrawal: number;
  marginDepositOverride: number | null;
  marginWithdrawalOverride: number | null;
  marginDepositDefault: number;
  marginWithdrawalDefault: number;
  providerDeposit: PaymentProvider | null;
  providerWithdrawal: PaymentProvider | null;
  isCustom: boolean;
}

type PaymentProvider = "PIXPAY" | "MAVIANCE" | "PAWAPAY" | "ACCOUNTPE" | "PAYDUNYA" | "MESOMB" | "AFRIBAPAY";

interface GlobalOperatorFeeRoute {
  country: string;
  countryName?: string;
  countryFlag?: string | null;
  operator: string;
  operatorName?: string;
  providerDeposit: PaymentProvider;
  providerWithdrawal: PaymentProvider;
  providerFeesDeposit: Record<PaymentProvider, number>;
  providerFeesWithdrawal: Record<PaymentProvider, number>;
  availableProvidersDeposit: PaymentProvider[];
  availableProvidersWithdrawal: PaymentProvider[];
}

interface GlobalOperatorFeesResponse {
  operators: GlobalOperatorFeeRoute[];
}

const PAYMENT_PROVIDER_LABELS: Record<PaymentProvider, string> = {
  PIXPAY: "PixPay",
  MAVIANCE: "Maviance",
  PAWAPAY: "pawaPay",
  ACCOUNTPE: "AccountPe",
  PAYDUNYA: "PayDunya",
  MESOMB: "MeSomb",
  AFRIBAPAY: "Afribapay",
};

const PAYMENT_PROVIDERS = Object.entries(PAYMENT_PROVIDER_LABELS) as [PaymentProvider, string][];

function PctInput({
  value,
  placeholder,
  label,
  onChange,
}: {
  value: string;
  placeholder?: string;
  label: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <input
        type="text"
        inputMode="decimal"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-16 text-xs text-right pr-4 border border-border rounded px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-primary bg-background"
      />
      <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">%</span>
    </div>
  );
}

function OperatorFeesSection({ userId }: { userId: number }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const {
    data: fees,
    isLoading: feesLoading,
    isError: feesFailed,
    refetch,
  } = useGetAdminUserOperatorFees<OpFeeRow[]>(userId, {
    query: {
      enabled: userId > 0,
      queryKey: getGetAdminUserOperatorFeesQueryKey(userId),
    },
  });
  const globalFeesQuery = useQuery<GlobalOperatorFeesResponse>({
    queryKey: ["/api/admin/operator-fees"],
    queryFn: () => customFetch<GlobalOperatorFeesResponse>("/api/admin/operator-fees"),
    retry: 1,
  });
  const routeRows = globalFeesQuery.data?.operators ?? [];
  const visibleCountryGroups = useMemo(() => {
    const byCurrency = new Map<string, {
      currency: string;
      label: string;
      flag: string;
      countries: Array<{ code: string; name: string; flag?: string; operators: string[] }>;
    }>();
    const routeCountries = [...new Set(routeRows.map((row) => row.country))];
    for (const code of routeCountries) {
      const countryRoutes = routeRows.filter((row) => row.country === code);
      const metadata = countryRoutes[0];
      const countryInfo = COUNTRIES.find((item) => item.code === code);
      const currency = countryInfo?.currency ?? "AUTRE";
      const template = COUNTRY_GROUPS.find((group) => group.currency === currency);
      const group = byCurrency.get(currency) ?? {
        currency,
        label: template?.label ?? `Afrique (${currency})`,
        flag: template?.flag ?? "🌍",
        countries: [],
      };
      group.countries.push({
        code,
        name: metadata?.countryName ?? countryInfo?.name ?? code,
        flag: metadata?.countryFlag ?? countryInfo?.flag,
        operators: countryRoutes.map((row) => row.operator),
      });
      byCurrency.set(currency, group);
    }
    return [...byCurrency.values()];
  }, [routeRows]);

  // Local editable state: key = "CM__MTN"
  const [local, setLocal] = useState<Record<string, OpFeeRow>>({});
  const [marginDrafts, setMarginDrafts] = useState<Record<string, {
    deposit: string;
    withdrawal: string;
  }>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!fees) return;
    const map: Record<string, OpFeeRow> = {};
    const drafts: Record<string, { deposit: string; withdrawal: string }> = {};
    for (const row of fees) {
      const key = `${row.country}__${row.operator}`;
      map[key] = { ...row };
      drafts[key] = {
        deposit: formatPercentInputValue(row.marginDepositOverride),
        withdrawal: formatPercentInputValue(row.marginWithdrawalOverride),
      };
    }
    setLocal(map);
    setMarginDrafts(drafts);
    setDirty(false);
  }, [fees]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = Object.values(local).map((row) => {
        const key = `${row.country}__${row.operator}`;
        const draft = marginDrafts[key] ?? {
          deposit: formatPercentInputValue(row.marginDepositOverride),
          withdrawal: formatPercentInputValue(row.marginWithdrawalOverride),
        };
        const marginDeposit = parsePercentInputValue(draft.deposit);
        const marginWithdrawal = parsePercentInputValue(draft.withdrawal);
        if (marginDeposit === undefined || marginWithdrawal === undefined) {
          throw new Error("Saisissez un taux valide entre 0 et 100 %, avec deux décimales maximum.");
        }
        return {
          country: row.country,
          operator: row.operator,
          pixpayDeposit: row.pixpayDeposit,
          pixpayWithdrawal: row.pixpayWithdrawal,
          marginDeposit,
          marginWithdrawal,
          providerDeposit: row.providerDeposit,
          providerWithdrawal: row.providerWithdrawal,
        };
      });
      return customFetch(`/api/admin/users/${userId}/operator-fees`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      toast({ title: "Réglages du compte enregistrés" });
      setDirty(false);
      qc.invalidateQueries({ queryKey: getGetAdminUserOperatorFeesQueryKey(userId) });
    },
    onError: (error) => toast({
      title: error instanceof Error ? error.message : "Erreur de sauvegarde",
      variant: "destructive",
    }),
  });

  type EditableOperatorFeeField =
    | "marginDeposit"
    | "marginWithdrawal"
    | "pixpayDeposit"
    | "pixpayWithdrawal"
    | "providerDeposit"
    | "providerWithdrawal";
  const update = (
    country: string,
    operator: string,
    field: EditableOperatorFeeField,
    value: number | PaymentProvider | null,
  ) => {
    const key = `${country}__${operator}`;
    setLocal((prev) => {
      const current = prev[key] ?? getRow(country, operator);
      const marginDepositOverride = field === "marginDeposit"
        ? value as number | null
        : current.marginDepositOverride;
      const marginWithdrawalOverride = field === "marginWithdrawal"
        ? value as number | null
        : current.marginWithdrawalOverride;
      return {
        ...prev,
        [key]: {
          ...current,
          [field]: value,
          marginDepositOverride,
          marginWithdrawalOverride,
          marginDeposit: marginDepositOverride ?? current.marginDepositDefault,
          marginWithdrawal: marginWithdrawalOverride ?? current.marginWithdrawalDefault,
          isCustom: marginDepositOverride !== null || marginWithdrawalOverride !== null,
        } as OpFeeRow,
      };
    });
    setDirty(true);
  };

  const updateMarginDraft = (
    country: string,
    operator: string,
    type: "DEPOSIT" | "WITHDRAWAL",
    value: string,
  ) => {
    const key = `${country}__${operator}`;
    setMarginDrafts((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? { deposit: "", withdrawal: "" }),
        [type === "DEPOSIT" ? "deposit" : "withdrawal"]: value,
      },
    }));
    const parsed = parsePercentInputValue(value);
    if (parsed !== undefined) {
      update(country, operator, type === "DEPOSIT" ? "marginDeposit" : "marginWithdrawal", parsed);
    } else {
      setDirty(true);
    }
  };

  const getRow = (country: string, operator: string): OpFeeRow => {
    const key = `${country}__${operator}`;
    return local[key] ?? {
      country,
      operator,
      pixpayDeposit: 0,
      pixpayWithdrawal: 0,
      marginDeposit: 0.015,
      marginWithdrawal: 0.015,
      marginDepositOverride: null,
      marginWithdrawalOverride: null,
      marginDepositDefault: 0.015,
      marginWithdrawalDefault: 0.015,
      providerDeposit: null,
      providerWithdrawal: null,
      isCustom: false,
    };
  };

  if (feesLoading || globalFeesQuery.isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Configuration des frais</CardTitle></CardHeader>
        <CardContent><Skeleton className="h-40 w-full" /></CardContent>
      </Card>
    );
  }

  if (feesFailed || globalFeesQuery.isError) {
    return (
      <Card>
        <CardHeader><CardTitle className="text-base">Frais et fournisseur par opérateur</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p role="alert" data-testid={`status-user-operator-fees-error-${userId}`} className="text-sm text-muted-foreground">
            Les informations de frais par opérateur sont indisponibles. Les détails du compte restent accessibles.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 text-xs"
            onClick={() => {
              void refetch();
              void globalFeesQuery.refetch();
            }}
            data-testid={`button-retry-user-operator-fees-${userId}`}
          >
            <RefreshCw className="h-3 w-3" />
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-base">Frais et fournisseur par opérateur</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Choisissez séparément le fournisseur du dépôt et du retrait pour ce compte. « Global » reprend la grille générale. Les frais fournisseur restent en lecture seule; seule la marge peut être personnalisée.
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0">
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => refetch()}>
              <RefreshCw className="h-3 w-3" />
              Actualiser
            </Button>
            {dirty && (
              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                Sauvegarder
              </Button>
            )}
          </div>
        </div>
        {dirty && (
          <div className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            Modifications non sauvegardées. Cliquez sur Sauvegarder pour les appliquer.
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0">
        <Accordion type="multiple" defaultValue={[]} className="divide-y">
          {visibleCountryGroups.map((group) => (
            <AccordionItem key={group.currency} value={group.currency} className="border-0">
              <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/20 [&[data-state=open]]:bg-muted/30">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{group.label}</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="p-0">
                {group.countries.map((country) => (
                  <div key={country.code} className="border-t">
                    {/* Country sub-header */}
                    <div className="flex items-center gap-2 px-4 py-2 bg-muted/10">
                      <span className="text-sm font-medium text-muted-foreground">
                        {country.flag} {country.name}
                      </span>
                    </div>
                    {country.operators.map((op) => {
                      const row = getRow(country.code, op);
                      const marginDraft = marginDrafts[`${country.code}__${op}`] ?? {
                        deposit: formatPercentInputValue(row.marginDepositOverride),
                        withdrawal: formatPercentInputValue(row.marginWithdrawalOverride),
                      };
                      const hasCustomProvider = Boolean(row.providerDeposit || row.providerWithdrawal);
                      const hasCustomSettings = row.isCustom || hasCustomProvider;
                      const globalRoute = routeRows.find(
                        (item) => item.country === country.code && item.operator === op,
                      );
                      const totalDeposit = row.pixpayDeposit + row.marginDeposit;
                      const totalWithdrawal = row.pixpayWithdrawal + row.marginWithdrawal;
                      const providersFor = (type: "DEPOSIT" | "WITHDRAWAL") => {
                        const available = type === "DEPOSIT"
                          ? globalRoute?.availableProvidersDeposit ?? []
                          : globalRoute?.availableProvidersWithdrawal ?? [];
                        const current = type === "DEPOSIT" ? row.providerDeposit : row.providerWithdrawal;
                        return PAYMENT_PROVIDERS.filter(([provider]) => available.includes(provider) || provider === current);
                      };
                      const globalProviderFor = (type: "DEPOSIT" | "WITHDRAWAL") =>
                        type === "DEPOSIT" ? globalRoute?.providerDeposit : globalRoute?.providerWithdrawal;
                      const changeProvider = (type: "DEPOSIT" | "WITHDRAWAL", value: string) => {
                        const selectedProvider = value === "GLOBAL"
                          ? globalProviderFor(type)
                          : value as PaymentProvider;
                        const providerField = type === "DEPOSIT" ? "providerDeposit" : "providerWithdrawal";
                        const feeField = type === "DEPOSIT" ? "pixpayDeposit" : "pixpayWithdrawal";
                        const rates = type === "DEPOSIT"
                          ? globalRoute?.providerFeesDeposit
                          : globalRoute?.providerFeesWithdrawal;
                        update(
                          country.code,
                          op,
                          providerField,
                          value === "GLOBAL" ? null : value as PaymentProvider,
                        );
                        const selectedFee = selectedProvider ? rates?.[selectedProvider] : undefined;
                        if (selectedFee !== undefined && Number.isFinite(selectedFee)) {
                          update(country.code, op, feeField, selectedFee);
                        }
                      };
                      return (
                        <div
                          key={op}
                          className={`px-4 py-3 border-b last:border-0 ${hasCustomSettings ? "bg-primary/10" : ""}`}
                        >
                          {/* Operator name */}
                          <div className="flex items-center gap-2 mb-2">
                            <OperatorLogo operator={op} size="sm" decorative />
                            <p className="text-xs font-bold">{globalRoute?.operatorName ?? OPERATOR_LABELS[op] ?? op}</p>
                            {hasCustomSettings && (
                              <span className="text-[9px] bg-primary/15 text-primary-ink font-semibold px-1.5 py-0.5 rounded-full">
                                Personnalisé
                              </span>
                            )}
                          </div>
                          {/* Dépôt row */}
                          <div className="grid grid-cols-[48px_minmax(110px,1.3fr)_minmax(54px,.7fr)_minmax(54px,.7fr)_48px] gap-1.5 items-center mb-1.5">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase">Dépôt</span>
                            <div className="min-w-0">
                              <p className="text-[9px] text-muted-foreground font-medium mb-0.5 text-center">Fournisseur</p>
                              <Select
                                value={row.providerDeposit ?? "GLOBAL"}
                                onValueChange={(value) => changeProvider("DEPOSIT", value)}
                                disabled={!globalRoute || globalFeesQuery.isLoading}
                              >
                                <SelectTrigger
                                  className="h-8 px-1.5 text-[10px]"
                                  aria-label={`Fournisseur de dépôt pour ${OPERATOR_LABELS[op] ?? op}, ${country.name}`}
                                  data-testid={`select-user-deposit-provider-${userId}-${country.code}-${op.toLowerCase()}`}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="GLOBAL">
                                    Global · {globalProviderFor("DEPOSIT") ? PAYMENT_PROVIDER_LABELS[globalProviderFor("DEPOSIT")!] : "indisponible"}
                                  </SelectItem>
                                  {providersFor("DEPOSIT").map(([provider, label]) => (
                                    <SelectItem
                                      key={provider}
                                      value={provider}
                                      disabled={!globalRoute?.availableProvidersDeposit.includes(provider)}
                                    >
                                      {label}
                                      {provider === row.providerDeposit && !globalRoute?.availableProvidersDeposit.includes(provider)
                                        ? " · route inactive"
                                        : ""}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <p className="text-[9px] text-muted-foreground font-medium mb-0.5 text-center">Frais</p>
                              <div
                                className="w-16 rounded border border-border bg-muted/30 px-1.5 py-1 pr-4 text-right text-xs tabular-nums relative"
                                aria-label="Frais fournisseur global, non modifiable par compte"
                                title="Frais fournisseur global, non modifiable par compte"
                                data-testid={`text-user-global-provider-fee-${userId}-${country.code}-${op.toLowerCase()}-deposit`}
                              >
                                {(row.pixpayDeposit * 100).toFixed(2)}
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">%</span>
                              </div>
                            </div>
                            <div>
                              <p className="text-[9px] text-primary-ink font-medium mb-0.5 text-center">Marge</p>
                              <PctInput
                                label={`Marge de dépôt pour ${OPERATOR_LABELS[op] ?? op}, ${country.name}`}
                                value={marginDraft.deposit}
                                placeholder={formatPercentInputValue(row.marginDepositDefault)}
                                onChange={(value) => updateMarginDraft(country.code, op, "DEPOSIT", value)}
                              />
                            </div>
                            <div className="text-center">
                              <p className="text-[9px] text-emerald-500 font-medium mb-0.5">Total</p>
                              <span className="text-xs font-bold text-emerald-700">{(totalDeposit * 100).toFixed(2)}%</span>
                            </div>
                          </div>
                          {/* Retrait row */}
                          <div className="grid grid-cols-[48px_minmax(110px,1.3fr)_minmax(54px,.7fr)_minmax(54px,.7fr)_48px] gap-1.5 items-center">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase">Retrait</span>
                            <div className="min-w-0">
                              <p className="text-[9px] text-muted-foreground font-medium mb-0.5 text-center">Fournisseur</p>
                              <Select
                                value={row.providerWithdrawal ?? "GLOBAL"}
                                onValueChange={(value) => changeProvider("WITHDRAWAL", value)}
                                disabled={!globalRoute || globalFeesQuery.isLoading}
                              >
                                <SelectTrigger
                                  className="h-8 px-1.5 text-[10px]"
                                  aria-label={`Fournisseur de retrait pour ${OPERATOR_LABELS[op] ?? op}, ${country.name}`}
                                  data-testid={`select-user-withdrawal-provider-${userId}-${country.code}-${op.toLowerCase()}`}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="GLOBAL">
                                    Global · {globalProviderFor("WITHDRAWAL") ? PAYMENT_PROVIDER_LABELS[globalProviderFor("WITHDRAWAL")!] : "indisponible"}
                                  </SelectItem>
                                  {providersFor("WITHDRAWAL").map(([provider, label]) => (
                                    <SelectItem
                                      key={provider}
                                      value={provider}
                                      disabled={!globalRoute?.availableProvidersWithdrawal.includes(provider)}
                                    >
                                      {label}
                                      {provider === row.providerWithdrawal && !globalRoute?.availableProvidersWithdrawal.includes(provider)
                                        ? " · route inactive"
                                        : ""}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <div
                                className="w-16 rounded border border-border bg-muted/30 px-1.5 py-1 pr-4 text-right text-xs tabular-nums relative"
                                aria-label="Frais fournisseur global, non modifiable par compte"
                                title="Frais fournisseur global, non modifiable par compte"
                                data-testid={`text-user-global-provider-fee-${userId}-${country.code}-${op.toLowerCase()}-withdrawal`}
                              >
                                {(row.pixpayWithdrawal * 100).toFixed(2)}
                                <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">%</span>
                              </div>
                            </div>
                            <div>
                              <PctInput
                                label={`Marge de retrait pour ${OPERATOR_LABELS[op] ?? op}, ${country.name}`}
                                value={marginDraft.withdrawal}
                                placeholder={formatPercentInputValue(row.marginWithdrawalDefault)}
                                onChange={(value) => updateMarginDraft(country.code, op, "WITHDRAWAL", value)}
                              />
                            </div>
                            <div className="text-center">
                              <span className="text-xs font-bold text-emerald-700">{(totalWithdrawal * 100).toFixed(2)}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </AccordionContent>
            </AccordionItem>
          ))}
          <AccordionItem value="USDT" className="border-0">
            <AccordionTrigger className="px-4 py-3 text-left hover:no-underline hover:bg-muted/20 [&[data-state=open]]:bg-muted/30">
              <div className="min-w-0">
                <p className="text-sm font-semibold">Frais USDT personnalisés</p>
                <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                  Dépôt et retrait crypto pour cet utilisateur
                </p>
              </div>
            </AccordionTrigger>
            <AccordionContent className="p-0">
              <UsdtFeesSection userId={userId} />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
}

// ── USDT Fees Section ──────────────────────────────────────────────────────────
function UsdtFeesSection({ userId }: { userId: number }) {
  const { toast } = useToast();

  const { data, isLoading, refetch } = useQuery<{
    depositRate: number | null;
    withdrawRate: number | null;
    depositDefault: number;
    withdrawDefault: number;
  }>({
    queryKey: ["admin-usdt-fees", userId],
    queryFn: () => customFetch(`/api/admin/users/${userId}/usdt-fees`),
  });

  const [depInput, setDepInput]  = useState<string>("");
  const [wdInput, setWdInput]    = useState<string>("");

  useEffect(() => {
    if (!data) return;
    setDepInput(formatPercentInputValue(data.depositRate));
    setWdInput(formatPercentInputValue(data.withdrawRate));
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (body: { depositRate?: number | null; withdrawRate?: number | null }) =>
      customFetch(`/api/admin/users/${userId}/usdt-fees`, { method: "PUT", body: JSON.stringify(body) }),
    onSuccess: () => {
      toast({ title: "Frais USDT mis à jour" });
      refetch();
    },
    onError: () => toast({ title: "Erreur lors de la sauvegarde", variant: "destructive" }),
  });

  const handleSave = () => {
    const depVal = parsePercentInputValue(depInput);
    const wdVal = parsePercentInputValue(wdInput);
    if (depVal === undefined || wdVal === undefined) {
      toast({ title: "Taux invalide : saisissez une valeur entre 0 et 100 %.", variant: "destructive" });
      return;
    }
    saveMutation.mutate({ depositRate: depVal, withdrawRate: wdVal });
  };

  const depPlaceholder = `Défaut : ${((data?.depositDefault ?? 0) * 100).toFixed(2)}%`;
  const wdPlaceholder  = `Défaut : ${((data?.withdrawDefault ?? 0.01) * 100).toFixed(2)}%`;

  return (
      <div className="space-y-4 border-t px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Définissez des frais spécifiques pour cet utilisateur. Laissez vide pour utiliser le défaut.
          </p>
          <Button size="sm" variant="outline" className="h-8 shrink-0 gap-1.5 text-xs" onClick={() => refetch()}>
            <RefreshCw className="h-3 w-3" />
            Actualiser
          </Button>
        </div>
        {isLoading ? (
          <div className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
        ) : (
          <div className="space-y-4">
            {/* Dépôt USDT */}
            <div className="flex items-center gap-4 p-3 rounded-lg border border-border bg-muted/20">
              <div className="flex-1">
                <p className="text-sm font-semibold">Frais de dépôt USDT</p>
                <p className="text-xs text-muted-foreground">Appliqué au dépôt crypto via IziChangePay</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-28">
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={depInput}
                    onChange={(e) => setDepInput(e.target.value)}
                    placeholder={depPlaceholder}
                    className="pr-7 text-sm"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                </div>
                {data?.depositRate !== null && (
                  <Badge className="bg-primary/15 text-primary-ink border-primary/30 text-[10px]">Personnalisé</Badge>
                )}
              </div>
            </div>

            {/* Retrait USDT */}
            <div className="flex items-center gap-4 p-3 rounded-lg border border-border bg-muted/20">
              <div className="flex-1">
                <p className="text-sm font-semibold">Frais de retrait USDT</p>
                <p className="text-xs text-muted-foreground">Appliqué au retrait crypto (adresse externe)</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-28">
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={wdInput}
                    onChange={(e) => setWdInput(e.target.value)}
                    placeholder={wdPlaceholder}
                    className="pr-7 text-sm"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                </div>
                {data?.withdrawRate !== null && (
                  <Badge className="bg-primary/15 text-primary-ink border-primary/30 text-[10px]">Personnalisé</Badge>
                )}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <Button
                  size="sm"
                  className="w-full gap-1.5 sm:w-auto"
                  onClick={handleSave}
                  disabled={saveMutation.isPending}
                  data-testid="button-save-user-usdt-fees"
                >
                  {saveMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Sauvegarder
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full gap-1.5 text-rose-600 hover:text-rose-700 sm:w-auto"
                  onClick={() => { setDepInput(""); setWdInput(""); saveMutation.mutate({ depositRate: null, withdrawRate: null }); }}
                  disabled={saveMutation.isPending}
                  data-testid="button-reset-user-usdt-fees"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Réinitialiser
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Laisser vide = défaut (2% dépôt et retrait)</p>
            </div>
          </div>
        )}
      </div>
  );
}

export default function AdminUserDetail() {
  const params = useParams<{ id: string }>();
  const rawUserId = params.id ?? "";
  const userId = Number(rawUserId);
  const validUserId = /^\d+$/.test(rawUserId) && Number.isSafeInteger(userId) && userId > 0;
  const qc = useQueryClient();
  const { toast } = useToast();
  const [kybOverrideOpen, setKybOverrideOpen] = useState(false);
  const [kybOverrideReason, setKybOverrideReason] = useState("");
  const [walletsExpanded, setWalletsExpanded] = useState(false);

  useEffect(() => {
    setWalletsExpanded(false);
  }, [userId]);

  const userDetailQueryKey = getGetAdminUserDetailQueryKey(userId);
  const { data, isLoading, isError, error, refetch } = useGetAdminUserDetail<UserDetail>(userId, {
    query: {
      enabled: validUserId,
      queryKey: userDetailQueryKey,
    },
  });

  const roleMutation = useMutation({
    mutationFn: (role: string) =>
      customFetch(`/api/admin/users/${userId}/role`, { method: "PATCH", body: JSON.stringify({ role }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: userDetailQueryKey });
      qc.invalidateQueries({ queryKey: ["admin-users"] });
      toast({ title: "Rôle mis à jour" });
    },
  });

  const banMutation = useMutation({
    mutationFn: (status: "ACTIVE" | "BANNED") =>
      customFetch(`/api/admin/users/${userId}/ban`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: (result: any) => {
      qc.invalidateQueries({ queryKey: userDetailQueryKey });
      qc.invalidateQueries({ queryKey: ["admin-users"] });
      toast({ title: result.message ?? "Statut mis à jour" });
    },
    onError: () => toast({ title: "Erreur", variant: "destructive" }),
  });

  const kycMutation = useMutation({
    mutationFn: async (body: { kycStatus?: string; kybStatus?: string; kybOverrideReason?: string }) => {
      const result = await customFetch<VerificationUpdate>(
        `/api/admin/kyc/profile/${userId}`,
        { method: "PATCH", body: JSON.stringify(body) },
      );
      if (
        !result.success ||
        typeof result.kycStatus !== "string" ||
        typeof result.kybStatus !== "string" ||
        (body.kycStatus !== undefined && result.kycStatus !== body.kycStatus) ||
        (body.kybStatus !== undefined && result.kybStatus !== body.kybStatus)
      ) {
        throw new Error("The saved verification status did not match the requested status.");
      }
      return result;
    },
    onSuccess: async (result) => {
      qc.setQueryData<UserDetail>(userDetailQueryKey, (current) =>
        current
          ? { ...current, kycStatus: result.kycStatus, kybStatus: result.kybStatus }
          : current,
      );
      await Promise.all([
        qc.invalidateQueries({ queryKey: userDetailQueryKey }),
        qc.invalidateQueries({ queryKey: ["admin-users"] }),
      ]);
      setKybOverrideOpen(false);
      setKybOverrideReason("");
      toast({ title: "Vérification mise à jour" });
    },
    onError: (error: Error) => toast({
      title: "Impossible de confirmer la vérification",
      description: error.message,
      variant: "destructive",
    }),
  });

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-32 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  if (!validUserId) {
    return (
      <div className="max-w-5xl mx-auto space-y-4 py-12 text-center">
        <p role="alert" data-testid="status-admin-user-invalid-id" className="text-muted-foreground">
          L’identifiant de ce compte est invalide.
        </p>
        <Button asChild variant="outline">
          <Link href="/admin/users" data-testid="link-back-admin-users">Retour à la liste</Link>
        </Button>
      </div>
    );
  }

  if (!data && isError) {
    const status = error && typeof error === "object" && "status" in error
      ? (error as { status?: unknown }).status
      : undefined;
    const notFound = status === 404;
    const statusText = typeof status === "number" ? ` (HTTP ${status})` : "";
    return (
      <div className="max-w-5xl mx-auto space-y-4 py-12 text-center">
        <p role="alert" data-testid="status-admin-user-load-error" className="text-muted-foreground">
          {notFound
            ? "Utilisateur introuvable."
            : `Impossible de charger la fiche utilisateur${statusText}. Le compte n’est pas forcément absent.`}
        </p>
        <div className="flex justify-center gap-2">
          {!notFound && (
            <Button variant="outline" onClick={() => void refetch()} data-testid="button-retry-admin-user">
              Réessayer
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/admin/users" data-testid="link-back-admin-users">Retour à la liste</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-5xl mx-auto space-y-4 py-12 text-center">
        <p role="alert" data-testid="status-admin-user-no-data" className="text-muted-foreground">
          Aucune donnée n’a été reçue pour cette fiche.
        </p>
        <Button asChild variant="outline">
          <Link href="/admin/users" data-testid="link-back-admin-users">Retour à la liste</Link>
        </Button>
      </div>
    );
  }

  const { user, wallets, kycDocuments, kycStatus, kybStatus } = data;
  const sortedWallets = [...wallets].sort(
    (left, right) => parseWalletBalance(right.balance) - parseWalletBalance(left.balance),
  );
  const visibleWallets = sortedWallets.slice(0, 2);
  const remainingWallets = sortedWallets.slice(2);
  const identityDocumentsComplete = ["ID_FRONT", "ID_BACK", "SELFIE"].every((type) =>
    kycDocuments.some((document) => document.type === type),
  );
  const missingBusinessDocuments = BUSINESS_DOCUMENT_TYPES.filter((type) =>
    !kycDocuments.some((document) => document.type === type),
  );
  const businessDocumentsComplete = missingBusinessDocuments.length === 0;

  const refresh = () => qc.invalidateQueries({ queryKey: userDetailQueryKey });

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-6">
      {/* Back + header */}
      <div>
        <Link href="/admin/users">
          <Button variant="ghost" size="sm" className="gap-2 mb-3 -ml-2">
            <ArrowLeft className="h-4 w-4" />
            Retour aux utilisateurs
          </Button>
        </Link>
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-bold flex-shrink-0">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold truncate">{user.name}</h1>
              {user.role === "ADMIN" && (
                <Badge variant="outline" className="text-primary-ink border-primary/30 bg-primary/15">
                  <ShieldCheck className="h-3.5 w-3.5 mr-1" />Admin
                </Badge>
              )}
              {user.status === "BANNED" && (
                <Badge variant="outline" className="text-red-700 border-red-300 bg-red-50 font-semibold">
                  <Ban className="h-3.5 w-3.5 mr-1" />Compte banni
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground break-all text-sm">{user.email}</p>
            <p className="text-sm text-muted-foreground">
              {getFlag(user.country)} {user.country ?? "—"} · Inscrit le {fmtDate(user.createdAt)}
            </p>
          </div>
        </div>
      </div>

      {/* Wallets + Actions */}
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Wallets with editable balances */}
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-muted-foreground" />
              <CardTitle className="text-sm font-medium text-muted-foreground">Portefeuilles</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {wallets.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun portefeuille</p>
            ) : (
              <div className="space-y-2" data-testid="list-admin-wallet-balances">
                {visibleWallets.map((w) => (
                  <WalletBalanceEditor key={w.id} wallet={w} userId={userId} onSaved={refresh} />
                ))}
                {remainingWallets.length > 0 && (
                  <>
                    <div
                      id={`admin-user-wallets-extra-${userId}`}
                      className="space-y-2"
                      hidden={!walletsExpanded}
                    >
                      {walletsExpanded && remainingWallets.map((w) => (
                        <WalletBalanceEditor key={w.id} wallet={w} userId={userId} onSaved={refresh} />
                      ))}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="mt-2 h-auto min-h-10 w-full justify-between px-2 py-2 text-xs text-muted-foreground"
                      aria-expanded={walletsExpanded}
                      aria-controls={`admin-user-wallets-extra-${userId}`}
                      data-testid="button-toggle-wallets"
                      onClick={() => setWalletsExpanded((expanded) => !expanded)}
                    >
                      <span>{walletsExpanded ? "Masquer les autres soldes" : "Afficher les autres soldes"}</span>
                      <ChevronDown className={`h-4 w-4 transition-transform ${walletsExpanded ? "rotate-180" : ""}`} />
                    </Button>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Role + Ban */}
        <Card className={`min-w-0 ${user.status === "BANNED" ? "border-red-200 bg-red-50/50" : ""}`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Gestion du compte</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Role */}
            <div>
              <p className="text-xs text-muted-foreground mb-1.5">Rôle</p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="w-full h-auto whitespace-nowrap px-2 py-2 text-xs">
                    {user.role === "ADMIN" ? "Rétrograder en utilisateur" : "Promouvoir en admin"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{user.role === "ADMIN" ? "Rétrograder ?" : "Promouvoir en admin ?"}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {user.role === "ADMIN" ? `${user.name} perdra tous les accès admin.` : `${user.name} aura accès au panneau d'administration.`}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction onClick={() => roleMutation.mutate(user.role === "ADMIN" ? "USER" : "ADMIN")}>Confirmer</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>

            {/* Ban */}
            <div>
              <p className="text-xs text-muted-foreground mb-1.5">Suspension</p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={`w-full h-auto whitespace-nowrap px-2 py-2 text-xs ${user.status === "BANNED" ? "border-green-300 text-green-700 hover:bg-green-50" : "border-red-200 text-red-700 hover:bg-red-50"}`}
                    disabled={banMutation.isPending}
                  >
                    {user.status === "BANNED"
                      ? <><Unlock className="h-3.5 w-3.5 flex-shrink-0" />Réactiver le compte</>
                      : <><Ban className="h-3.5 w-3.5 flex-shrink-0" />Bannir l'utilisateur</>
                    }
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      {user.status === "BANNED" ? "Réactiver ce compte ?" : "Bannir cet utilisateur ?"}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {user.status === "BANNED"
                        ? `${user.name} pourra à nouveau accéder à son compte et effectuer des transactions.`
                        : `${user.name} sera immédiatement bloqué et ne pourra plus accéder à son compte. Ses portefeuilles seront conservés.`}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction
                      className={user.status === "BANNED" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}
                      onClick={() => banMutation.mutate(user.status === "BANNED" ? "ACTIVE" : "BANNED")}
                    >
                      {user.status === "BANNED" ? "Réactiver" : "Bannir"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>

            {/* KYC / KYB */}
            <div>
              <p className="text-xs text-muted-foreground mb-1.5">Vérification</p>
              <div className="space-y-2">
                {/* KYC */}
                <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <ShieldCheck className={`h-3.5 w-3.5 ${isVerificationApproved(kycStatus) ? "text-primary-ink" : "text-muted-foreground"}`} />
                    KYC
                  </div>
                  <Switch
                    checked={isVerificationApproved(kycStatus)}
                    disabled={kycMutation.isPending || (!isVerificationApproved(kycStatus) && !identityDocumentsComplete)}
                    onCheckedChange={(checked) =>
                      kycMutation.mutate({ kycStatus: checked ? "APPROVED" : "NOT_STARTED" })
                    }
                  />
                </div>
                {!identityDocumentsComplete && !isVerificationApproved(kycStatus) && (
                  <p className="px-1 text-[11px] text-muted-foreground">
                    Téléversez le recto, le verso et le selfie dans « Voir les documents » avant d’approuver le KYC.
                  </p>
                )}
                {/* KYB */}
                <div className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 ${!isVerificationApproved(kycStatus) && !isVerificationApproved(kybStatus) ? "opacity-40" : ""}`}>
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <ShieldCheck className={`h-3.5 w-3.5 ${isVerificationApproved(kybStatus) ? "text-primary-ink" : "text-muted-foreground"}`} />
                    KYB
                  </div>
                  <Switch
                    checked={isVerificationApproved(kybStatus)}
                    disabled={
                      kycMutation.isPending ||
                      (!isVerificationApproved(kycStatus) && !isVerificationApproved(kybStatus))
                    }
                    onCheckedChange={(checked) => {
                      if (!checked) {
                        kycMutation.mutate({ kybStatus: "NOT_STARTED" });
                      } else if (!businessDocumentsComplete) {
                        setKybOverrideReason("");
                        setKybOverrideOpen(true);
                      } else {
                        kycMutation.mutate({ kybStatus: "APPROVED" });
                      }
                    }}
                  />
                </div>
                {!businessDocumentsComplete && (
                  <p className="px-1 text-[11px] text-muted-foreground">
                    Pièces absentes : {missingBusinessDocuments.map((type) => BUSINESS_DOCUMENT_LABELS[type]).join(", ")}.
                    {isVerificationApproved(kybStatus)
                      ? " Le statut vérifié est conservé pendant l’ajout de l’attestation."
                      : " L’admin peut activer le KYB par dérogation avec un motif."}
                  </p>
                )}
                <Button asChild variant="outline" className="h-auto min-h-9 w-full gap-2 py-2">
                  <Link href={`/admin/kyc/${userId}`} data-testid="button-view-user-documents">
                    <FileText className="h-4 w-4 shrink-0" />
                    <span className="whitespace-nowrap">Voir les documents</span>
                  </Link>
                </Button>
                <AlertDialog open={kybOverrideOpen} onOpenChange={setKybOverrideOpen}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Activer le KYB par dérogation ?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Pièces absentes : {missingBusinessDocuments.map((type) => BUSINESS_DOCUMENT_LABELS[type]).join(", ")}.
                        Elles resteront à transmettre. Le motif sera conservé dans le dossier administratif.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="space-y-2">
                      <label htmlFor="kyb-override-reason" className="text-sm font-medium">
                        Motif obligatoire
                      </label>
                      <Textarea
                        id="kyb-override-reason"
                        value={kybOverrideReason}
                        onChange={(event) => setKybOverrideReason(event.target.value)}
                        placeholder="Explique pourquoi le KYB est activé sans toutes les pièces."
                        rows={3}
                        maxLength={500}
                        data-testid="input-kyb-override-reason"
                      />
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                      <AlertDialogAction
                        disabled={kybOverrideReason.trim().length < 3 || kycMutation.isPending}
                        onClick={() => kycMutation.mutate({
                          kybStatus: "APPROVED",
                          kybOverrideReason: kybOverrideReason.trim(),
                        })}
                        data-testid="button-confirm-kyb-override"
                      >
                        Activer le KYB
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
            {user.role === "USER" && (
              <div className="border-t pt-4">
                <DeleteUserDialog userId={userId} email={user.email} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {data.feeCatalogAvailable === false && (
        <div
          role="status"
          data-testid={`status-user-fee-catalog-unavailable-${userId}`}
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
        >
          Le compte est chargé, mais le catalogue de frais par opérateur est indisponible pour le moment.
        </div>
      )}

      {/* Operator Fees Editor */}
      <OperatorFeesSection userId={userId} />

      {/* KYC Documents */}
      <Card>
        <CardHeader><CardTitle className="text-base">Documents KYC</CardTitle></CardHeader>
        <CardContent>
          {kycDocuments.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun document soumis.</p>
          ) : (
            <div className="space-y-2">
              {kycDocuments.map((doc) => {
                const StatusIcon = doc.status === "VERIFIED" ? CheckCircle2 : doc.status === "REJECTED" ? XCircle : Clock;
                const statusCls = doc.status === "VERIFIED" ? "text-green-600" : doc.status === "REJECTED" ? "text-red-600" : "text-amber-600";
                return (
                  <div key={doc.id} className="grid min-w-0 grid-cols-[1rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 rounded-lg border p-2.5 sm:grid-cols-[1rem_minmax(0,1fr)_auto] sm:items-center">
                    <StatusIcon className={`h-4 w-4 flex-shrink-0 ${statusCls}`} />
                    <div className="min-w-0 text-sm">
                      <span className="break-words font-medium">{DOC_LABELS[doc.type] ?? doc.type}</span>
                      {doc.fileName && <span className="ml-2 break-all font-mono text-xs text-muted-foreground">{doc.fileName}</span>}
                    </div>
                    <span className="col-start-2 text-xs text-muted-foreground sm:col-start-auto">{fmtDate(doc.createdAt)}</span>
                    <div className="col-start-2 min-w-0 sm:col-span-2">
                      <KycDocumentActions docId={doc.id} fileName={doc.fileName} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

    </div>
  );
}
