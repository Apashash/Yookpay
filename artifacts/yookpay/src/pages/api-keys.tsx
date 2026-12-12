import { useState } from "react";
import { KycGate } from "@/components/kyc-gate";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import {
  Plus, Key, ShieldCheck, Clock, ChevronRight,
  ArrowDownToLine, ArrowUpFromLine, BookOpen, Copy, Check, Hash,
} from "lucide-react";
import { YOOKPAY_DOCS_URL } from "@/lib/domains";

interface ApiKey {
  id: number;
  name: string;
  prefix: string;
  keyType: "payin" | "payout";
  active: boolean;
  lastUsedAt: string | null;
  createdAt: string;
}

const REVEAL_STORAGE_KEY = "yookpay_reveal_key";

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

export default function ApiKeys() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const [copiedId, setCopiedId] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [pendingType, setPendingType] = useState<"payin" | "payout" | null>(null);

  const handleCopyAccountNumber = async () => {
    if (!user?.accountNumber) return;
    try {
      await navigator.clipboard.writeText(user.accountNumber);
      setCopiedId(true);
      toast({ title: "Identifiant marchand copié" });
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      toast({ title: "Impossible de copier l’identifiant", variant: "destructive" });
    }
  };

  const { data, isLoading } = useQuery<{ keys: ApiKey[] }>({
    queryKey: ["api-keys"],
    queryFn: () => customFetch<{ keys: ApiKey[] }>("/api/api-keys"),
  });

  const createMutation = useMutation({
    mutationFn: ({ name, type }: { name: string; type: "payin" | "payout" }) =>
      customFetch<{ id: number; name: string; prefix: string; keyType: string; rawKey: string; createdAt: string }>("/api/api-keys", {
        method: "POST",
        body: JSON.stringify({ name, type }),
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["api-keys"] });
      setPendingType(null);
      setNewKeyName("");
      sessionStorage.setItem(REVEAL_STORAGE_KEY, JSON.stringify({ id: data.id, rawKey: data.rawKey, name: data.name, keyType: data.keyType }));
      navigate(`/api-keys/${data.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const activeKeys = data?.keys.filter((k) => k.active) ?? [];
  const payinKey  = activeKeys.find((k) => k.keyType === "payin");
  const payoutKey = activeKeys.find((k) => k.keyType === "payout");

  const handleGenerate = () => {
    if (!pendingType) return;
    createMutation.mutate({
      name: newKeyName.trim() || (pendingType === "payin" ? "Clé Payin" : "Clé Payout"),
      type: pendingType,
    });
  };

  return (
    <KycGate level="kyb">
    <div className="max-w-3xl mx-auto space-y-6">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clés API</h1>
        </div>
        <a
          href={YOOKPAY_DOCS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 text-xs font-medium text-primary-ink hover:underline transition-colors shrink-0 mt-1"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Documentation
        </a>
      </div>

      {/* ── Merchant ID ── */}
      {user?.accountNumber && (
        <div className="rounded-xl border border-border bg-card px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-muted text-foreground flex items-center justify-center shrink-0">
              <Hash className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Identifiant marchand (<code className="font-mono">user_id</code>)</p>
              <p className="text-sm font-mono font-semibold tracking-wide">{user.accountNumber}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs h-8 shrink-0"
            onClick={handleCopyAccountNumber}
          >
            {copiedId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId ? "Copié" : "Copier"}
          </Button>
        </div>
      )}

      {/* ── Keys grid ── */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Payin */}
        <KeySection
          type="payin"
          keyData={payinKey ?? null}
          isLoading={isLoading}
          onGenerate={() => { setPendingType("payin"); setNewKeyName(""); }}
          onClick={() => payinKey && navigate(`/api-keys/${payinKey.id}`)}
        />
        {/* Payout */}
        <KeySection
          type="payout"
          keyData={payoutKey ?? null}
          isLoading={isLoading}
          onGenerate={() => { setPendingType("payout"); setNewKeyName(""); }}
          onClick={() => payoutKey && navigate(`/api-keys/${payoutKey.id}`)}
        />
      </div>

      {/* ── Generate dialog ── */}
      <Dialog open={!!pendingType} onOpenChange={(open) => { if (!open) setPendingType(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="h-4 w-4" />
              Générer une clé {pendingType === "payin" ? "Payin" : "Payout"}
            </DialogTitle>
            <DialogDescription>
              Donnez un nom à votre clé pour l'identifier facilement (ex : Production, Site web).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="key-name">Nom de la clé</Label>
              <Input
                id="key-name"
                placeholder={pendingType === "payin" ? "ex : Payin Production" : "ex : Payout Production"}
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleGenerate(); }}
                maxLength={100}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingType(null)}>Annuler</Button>
            <Button onClick={handleGenerate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Génération…" : "Générer la clé"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </KycGate>
  );
}

function KeySection({
  type, keyData, isLoading, onGenerate, onClick,
}: {
  type: "payin" | "payout";
  keyData: ApiKey | null;
  isLoading: boolean;
  onGenerate: () => void;
  onClick: () => void;
}) {
  const isPayin = type === "payin";
  const accent  = isPayin
    ? "bg-primary/10 border-primary/30"
    : "bg-card border-border";
  const iconBg  = isPayin ? "bg-primary text-primary-foreground" : "bg-muted text-foreground";
  const Icon    = isPayin ? ArrowDownToLine : ArrowUpFromLine;

  return (
    <div className={`rounded-xl border ${accent} overflow-hidden`}>
      {/* Top */}
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/5">
        <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">{isPayin ? "Payin" : "Payout"}</p>
          <p className="text-xs text-muted-foreground">{isPayin ? "Encaissement" : "Versement sortant"}</p>
        </div>
        {keyData && (
          <Badge variant="outline" className="text-emerald-600 border-emerald-500/30 bg-emerald-500/10 text-[10px] shrink-0">
            Active
          </Badge>
        )}
      </div>

      {/* Body */}
      <div className="px-4 py-4">
        {isLoading ? (
          <Skeleton className="h-14 w-full rounded-lg" />
        ) : keyData ? (
          <button
            onClick={onClick}
            className="w-full text-left group"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1.5 min-w-0 flex-1">
                <p className="text-sm font-medium truncate">{keyData.name}</p>
                <code className="block text-xs font-mono text-muted-foreground">
                  {keyData.prefix}<span className="opacity-50">••••••••••••••••</span>
                </code>
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  <span>Créée le {new Date(keyData.createdAt).toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "short", year: "numeric" })}</span>
                  {keyData.lastUsedAt && (
                    <>
                      <span className="opacity-40">·</span>
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>{new Date(keyData.lastUsedAt).toLocaleDateString(document.documentElement.lang === "en" ? "en-US" : "fr-FR", { day: "2-digit", month: "short" })}</span>
                    </>
                  )}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform shrink-0" />
            </div>
          </button>
        ) : (
          <div className="flex flex-col items-center text-center gap-3 py-2">
            <Key className="h-7 w-7 text-muted-foreground/25" />
            <p className="text-xs text-muted-foreground">Aucune clé {isPayin ? "payin" : "payout"} active</p>
            <Button
              size="sm"
              variant={isPayin ? "default" : "outline"}
              className="gap-1.5 text-xs h-8"
              onClick={onGenerate}
            >
              <Plus className="h-3.5 w-3.5" />
              Générer
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
