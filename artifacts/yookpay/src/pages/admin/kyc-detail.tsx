import { useState } from "react";
import { Link, useParams } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  AlertCircle, ArrowLeft, Building2, CheckCircle2, Clock, Download, ExternalLink,
  Eye, FileText, Loader2, PenLine, User, XCircle,
} from "lucide-react";
import {
  Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

interface KycDoc {
  id: number;
  userId: number;
  type: string;
  status: string;
  fileName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface KycProfile {
  id: number;
  fullName: string | null;
  dateOfBirth: string | null;
  docType: string | null;
  docNumber: string | null;
  kycStatus: string;
  businessDescription: string | null;
  businessWebsite: string | null;
  businessCategory: string | null;
  businessType: string | null;
  niuNumber: string | null;
  rccmNumber: string | null;
  kybStatus: string;
  adminNotes: string | null;
  hasSignature: boolean;
  createdAt: string;
  updatedAt: string;
}

interface Submission {
  userId: number;
  userName: string;
  userEmail: string;
  profile: KycProfile;
  documents: KycDoc[];
}

type ReviewAction = "kycVerify" | "kycReject" | "kybVerify" | "kybReject";

const DOC_LABELS: Record<string, string> = {
  ID_FRONT: "Pièce d'identité : recto",
  ID_BACK: "Pièce d'identité : verso",
  SELFIE: "Selfie avec la pièce d'identité",
  KYB_STATUTS: "Statuts de l'entreprise",
  KYB_RCCM: "RCCM",
  KYB_NIU: "NIU",
  KYB_PLAN_LOC: "Plan de localisation",
  KYB_CONTRACT: "Contrat YookPay signé et cacheté",
  KYB_DECLARATION: "Déclaration sur l’honneur signée et cachetée",
};

const DOC_TYPE_LABELS: Record<string, string> = {
  CNI: "CNI",
  PASSEPORT: "Passeport",
  PERMIS: "Permis de conduire",
  SEJOUR: "Carte de séjour",
};

const STATUS_CONFIG: Record<string, { label: string; className: string; icon: typeof AlertCircle }> = {
  NOT_STARTED: { label: "Non démarré", className: "text-muted-foreground", icon: AlertCircle },
  PENDING: { label: "En attente", className: "text-amber-700 border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:text-amber-400", icon: Clock },
  VERIFIED: { label: "Approuvé", className: "text-green-700 border-green-200 bg-green-50 dark:bg-green-950/20 dark:text-green-400", icon: CheckCircle2 },
  APPROVED: { label: "Approuvé", className: "text-green-700 border-green-200 bg-green-50 dark:bg-green-950/20 dark:text-green-400", icon: CheckCircle2 },
  REJECTED: { label: "Rejeté", className: "text-red-700 border-red-200 bg-red-50 dark:bg-red-950/20 dark:text-red-400", icon: XCircle },
};

const isApproved = (status: string) => status === "VERIFIED" || status === "APPROVED";

function formatDate(date: string) {
  return new Date(date).toLocaleDateString(
    document.documentElement.lang === "en" ? "en-US" : "fr-FR",
    { day: "2-digit", month: "short", year: "numeric" },
  );
}

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.PENDING;
  const Icon = config.icon;
  return (
    <Badge variant="outline" className={`gap-1 text-xs ${config.className}`}>
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}

function ViewFileButton({ docId, fileName }: { docId: number; fileName: string | null }) {
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<{
    src: string;
    fileName: string;
    kind: "image" | "pdf" | "download";
  } | null>(null);
  const { toast } = useToast();

  const open = async () => {
    setLoading(true);
    try {
      const result = await customFetch<{ fileData: string | null; fileName: string | null }>(
        `/api/admin/kyc/doc/${docId}/file`,
      );
      if (!result.fileData) {
        toast({ title: "Document indisponible", variant: "destructive" });
        return;
      }
      const resolvedFileName = result.fileName ?? fileName ?? "Document KYC";
      const mimeType = result.fileData.match(/^data:([^;,]+)/i)?.[1]?.toLowerCase() ?? "";
      const kind = mimeType.startsWith("image/")
        ? "image"
        : mimeType === "application/pdf" || /\.pdf$/i.test(resolvedFileName)
          ? "pdf"
          : "download";
      setPreview({ src: result.fileData, fileName: resolvedFileName, kind });
    } catch {
      toast({
        title: "Impossible d’ouvrir le document",
        description: "Réessayez dans quelques instants.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-auto w-full min-w-0 max-w-full justify-start gap-1.5 whitespace-normal text-left text-xs sm:w-auto"
        onClick={open}
        disabled={loading}
        title={fileName ?? undefined}
        data-testid={`button-view-document-${docId}`}
      >
        <Eye className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 break-all text-left" data-testid={`text-document-filename-${docId}`}>
          {loading ? "Chargement…" : (fileName ?? "Voir")}
        </span>
      </Button>
      <Dialog open={Boolean(preview)} onOpenChange={(open) => { if (!open) setPreview(null); }}>
        <DialogContent className="w-[calc(100%-1rem)] max-h-[90dvh] max-w-6xl gap-3 overflow-y-auto p-3 sm:p-5">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle className="break-all text-sm">
              {preview?.fileName ?? "Aperçu du document"}
            </DialogTitle>
          </DialogHeader>
          {preview?.kind === "image" && (
            <div className="flex max-h-[76dvh] min-h-0 items-center justify-center overflow-auto rounded-lg bg-muted/40 p-2">
              <img
                src={preview.src}
                alt={preview.fileName}
                className="max-h-[72dvh] max-w-full object-contain"
                data-testid={`img-document-preview-${docId}`}
              />
            </div>
          )}
          {preview?.kind === "pdf" && (
            <iframe
              src={preview.src}
              title={preview.fileName}
              className="h-[72dvh] w-full rounded-lg border bg-white"
              data-testid={`iframe-document-preview-${docId}`}
            />
          )}
          {preview?.kind === "download" && (
            <div className="flex flex-col items-center gap-3 rounded-lg border bg-muted/30 p-6 text-center">
              <FileText className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                L’aperçu n’est pas disponible pour ce format.
              </p>
              <Button asChild variant="outline" className="max-w-full gap-2">
                <a href={preview.src} download={preview.fileName} className="min-w-0">
                  <Download className="h-4 w-4 shrink-0" />
                  <span className="break-all">{preview.fileName}</span>
                </a>
              </Button>
            </div>
          )}
          <div className="flex justify-end">
            <DialogClose asChild>
              <Button variant="outline" className="w-full sm:w-auto">
                Retour à la fiche
              </Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SignatureViewer({ userId }: { userId: number }) {
  const [loading, setLoading] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);

  const toggle = async () => {
    if (signature) {
      setSignature(null);
      return;
    }
    setLoading(true);
    try {
      const result = await customFetch<{ signatureData: string | null }>(
        `/api/admin/kyc/signature/${userId}`,
      );
      setSignature(result.signatureData ?? null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={toggle} disabled={loading}>
        <PenLine className="h-3.5 w-3.5" />
        {signature ? "Masquer la signature" : loading ? "Chargement…" : "Voir la signature"}
      </Button>
      {signature && (
        <div className="mt-2 overflow-hidden rounded-lg border bg-white p-2 dark:bg-zinc-900">
          <img src={signature} alt="Signature" className="max-h-28 w-full object-contain" />
        </div>
      )}
    </div>
  );
}

export default function AdminKycDetail() {
  const params = useParams<{ userId: string }>();
  const userId = Number(params.userId);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [action, setAction] = useState<ReviewAction | null>(null);
  const [adminNotes, setAdminNotes] = useState("");

  const { data, isLoading, isError } = useQuery<{ submissions: Submission[] }>({
    queryKey: ["admin-kyc-detail", userId],
    queryFn: () => customFetch<{ submissions: Submission[] }>(`/api/admin/kyc?userId=${userId}`),
    enabled: Number.isInteger(userId) && userId > 0,
  });

  const submission = data?.submissions.find((item) => item.userId === userId);

  const updateMutation = useMutation({
    mutationFn: (payload: { userId: number; kycStatus?: string; kybStatus?: string; adminNotes?: string }) =>
      customFetch(`/api/admin/kyc/profile/${payload.userId}`, {
        method: "PATCH",
        body: JSON.stringify({
          kycStatus: payload.kycStatus,
          kybStatus: payload.kybStatus,
          adminNotes: payload.adminNotes,
        }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-kyc-detail", userId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-kyc"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-user", userId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
      ]);
      setAction(null);
      setAdminNotes("");
      toast({ title: "Statut mis à jour" });
    },
    onError: () => {
      toast({ title: "Erreur", description: "Impossible de mettre à jour", variant: "destructive" });
    },
  });

  const confirmAction = () => {
    if (!submission || !action) return;
    const payload: { userId: number; kycStatus?: string; kybStatus?: string; adminNotes?: string } = {
      userId: submission.userId,
    };
    if (action === "kycVerify") payload.kycStatus = "VERIFIED";
    if (action === "kycReject") {
      payload.kycStatus = "REJECTED";
      payload.adminNotes = adminNotes;
    }
    if (action === "kybVerify") payload.kybStatus = "VERIFIED";
    if (action === "kybReject") {
      payload.kybStatus = "REJECTED";
      payload.adminNotes = adminNotes;
    }
    updateMutation.mutate(payload);
  };

  if (!Number.isInteger(userId) || userId <= 0) {
    return <p className="py-12 text-center text-muted-foreground">Dossier invalide.</p>;
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full rounded-lg" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    );
  }

  if (isError || !submission) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Button asChild variant="ghost" className="gap-2">
          <Link href="/admin/kyc"><ArrowLeft className="h-4 w-4" />Retour à la file KYC</Link>
        </Button>
        <p className="py-12 text-center text-muted-foreground">
          {isError ? "Impossible de charger ce dossier." : "Dossier introuvable."}
        </p>
      </div>
    );
  }

  const identityDocuments = submission.documents.filter((doc) =>
    ["ID_FRONT", "ID_BACK", "SELFIE"].includes(doc.type),
  );
  const businessDocuments = submission.documents.filter((doc) => doc.type.startsWith("KYB_"));

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 gap-2">
            <Link href="/admin/kyc"><ArrowLeft className="h-4 w-4" />Retour à la file KYC</Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{submission.userName}</h1>
            <p className="break-all text-sm text-muted-foreground">{submission.userEmail}</p>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/admin/users/${userId}`}>Retour au compte</Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4 text-primary" />Identité (KYC)
          </CardTitle>
          <StatusBadge status={submission.profile.kycStatus} />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div><span className="text-muted-foreground">Nom complet</span><p className="font-medium">{submission.profile.fullName ?? "—"}</p></div>
            <div><span className="text-muted-foreground">Date de naissance</span><p className="font-medium">{submission.profile.dateOfBirth ? formatDate(submission.profile.dateOfBirth) : "—"}</p></div>
            <div><span className="text-muted-foreground">Type de document</span><p className="font-medium">{submission.profile.docType ? DOC_TYPE_LABELS[submission.profile.docType] : "—"}</p></div>
            <div><span className="text-muted-foreground">Numéro</span><p className="break-all font-medium font-mono">{submission.profile.docNumber ?? "—"}</p></div>
          </div>
          <div className="space-y-2">
            {identityDocuments.length === 0 && <p className="text-sm text-muted-foreground">Aucun document d’identité envoyé.</p>}
            {identityDocuments.map((doc) => (
              <div key={doc.id} className="grid min-w-0 gap-2 rounded-lg bg-muted/50 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-center">
                <span className="min-w-0 break-words text-sm font-medium">{DOC_LABELS[doc.type] ?? doc.type}</span>
                <div className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
                  <StatusBadge status={doc.status} />
                  <ViewFileButton docId={doc.id} fileName={doc.fileName} />
                </div>
              </div>
            ))}
          </div>
          {!isApproved(submission.profile.kycStatus) && (
            <div className="flex flex-wrap gap-2">
              <Button className="gap-1.5 bg-green-600 text-white hover:bg-green-700" onClick={() => setAction("kycVerify")}>
                <CheckCircle2 className="h-3.5 w-3.5" />Valider KYC
              </Button>
              {submission.profile.kycStatus !== "REJECTED" && (
                <Button variant="destructive" className="gap-1.5" onClick={() => setAction("kycReject")}>
                  <XCircle className="h-3.5 w-3.5" />Rejeter KYC
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-primary" />Entreprise (KYB)
          </CardTitle>
          <StatusBadge status={submission.profile.kybStatus} />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div><span className="text-muted-foreground">Catégorie</span><p className="font-medium">{submission.profile.businessCategory ?? "—"}</p></div>
            <div><span className="text-muted-foreground">Forme juridique</span><p className="font-medium">{submission.profile.businessType ?? "—"}</p></div>
            <div><span className="text-muted-foreground">Numéro NIU</span><p className="break-all font-medium font-mono">{submission.profile.niuNumber || "—"}</p></div>
            <div><span className="text-muted-foreground">Numéro RCCM</span><p className="break-all font-medium font-mono">{submission.profile.rccmNumber || "—"}</p></div>
            {submission.profile.businessWebsite && (
              <div className="sm:col-span-2">
                <span className="text-muted-foreground">Site web</span>
                <a href={submission.profile.businessWebsite} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 break-all font-medium text-primary hover:underline">
                  {submission.profile.businessWebsite}<ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
            )}
            {submission.profile.businessDescription && (
              <div className="sm:col-span-2">
                <span className="text-muted-foreground">Description</span>
                <p className="mt-0.5 whitespace-pre-wrap break-words rounded bg-muted/50 p-2 text-xs font-medium leading-relaxed">{submission.profile.businessDescription}</p>
              </div>
            )}
          </div>
          <div className="space-y-2">
            {businessDocuments.length === 0 && <p className="text-sm text-muted-foreground">Aucun document d’entreprise envoyé.</p>}
            {businessDocuments.map((doc) => (
              <div key={doc.id} className="grid min-w-0 gap-2 rounded-lg bg-muted/50 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-center">
                <span className="min-w-0 break-words text-sm font-medium">{DOC_LABELS[doc.type] ?? doc.type}</span>
                <div className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
                  <StatusBadge status={doc.status} />
                  <ViewFileButton docId={doc.id} fileName={doc.fileName} />
                </div>
              </div>
            ))}
          </div>
          {submission.profile.hasSignature && <SignatureViewer userId={submission.userId} />}
          {!isApproved(submission.profile.kybStatus) && submission.profile.kybStatus !== "NOT_STARTED" && (
            <div className="flex flex-wrap gap-2">
              <Button className="gap-1.5 bg-green-600 text-white hover:bg-green-700" onClick={() => setAction("kybVerify")}>
                <CheckCircle2 className="h-3.5 w-3.5" />Valider KYB
              </Button>
              {submission.profile.kybStatus !== "REJECTED" && (
                <Button variant="destructive" className="gap-1.5" onClick={() => setAction("kybReject")}>
                  <XCircle className="h-3.5 w-3.5" />Rejeter KYB
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {submission.profile.adminNotes && (
        <Card className="border-destructive/20 bg-destructive/5">
          <CardContent className="p-4 text-sm text-destructive">
            <span className="font-semibold">Note admin :</span> {submission.profile.adminNotes}
          </CardContent>
        </Card>
      )}

      {action && (
        <Card className="border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {action === "kycVerify" && "Confirmer la validation KYC ?"}
              {action === "kycReject" && "Rejeter la vérification KYC ?"}
              {action === "kybVerify" && "Confirmer la validation KYB ?"}
              {action === "kybReject" && "Rejeter la vérification KYB ?"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(action === "kycReject" || action === "kybReject") && (
              <Textarea
                placeholder="Raison du rejet…"
                value={adminNotes}
                onChange={(event) => setAdminNotes(event.target.value)}
                rows={3}
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setAction(null)}>Annuler</Button>
              <Button
                className={(action === "kycVerify" || action === "kybVerify") ? "bg-green-600 text-white hover:bg-green-700" : ""}
                variant={(action === "kycReject" || action === "kybReject") ? "destructive" : "default"}
                disabled={((action === "kycReject" || action === "kybReject") && !adminNotes.trim()) || updateMutation.isPending}
                onClick={confirmAction}
              >
                {updateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirmer
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
