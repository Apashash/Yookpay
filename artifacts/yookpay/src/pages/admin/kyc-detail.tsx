import { useEffect, useState } from "react";
import { Link, useParams } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch, getGetAdminUserDetailQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  AlertCircle, ArrowLeft, Building2, CheckCircle2, Clock, ExternalLink,
  Loader2, PenLine, User, XCircle,
} from "lucide-react";
import { KycDocumentActions } from "@/components/admin/kyc-document-actions";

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
  KYB_CREATION_CERTIFICATE: "Attestation de création d’entreprise",
};

const DOC_TYPE_LABELS: Record<string, string> = {
  CNI: "CNI",
  PASSEPORT: "Passeport",
  PERMIS: "Permis de conduire",
  SEJOUR: "Carte de séjour",
};

const REQUIRED_IDENTITY_DOC_TYPES = ["ID_FRONT", "ID_BACK", "SELFIE"] as const;
const REQUIRED_BUSINESS_DOC_TYPES = [
  "KYB_STATUTS",
  "KYB_RCCM",
  "KYB_NIU",
  "KYB_PLAN_LOC",
  "KYB_CONTRACT",
  "KYB_DECLARATION",
  "KYB_CREATION_CERTIFICATE",
] as const;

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

function SignatureViewer({ userId }: { userId: number }) {
  const [loading, setLoading] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);

  useEffect(() => {
    const src = signature;
    return () => {
      if (src?.startsWith("blob:")) URL.revokeObjectURL(src);
    };
  }, [signature]);

  const toggle = async () => {
    if (signature) {
      setSignature(null);
      return;
    }
    setLoading(true);
    try {
      const blob = await customFetch<Blob>(`/api/admin/kyc/signature/${userId}`, {
        responseType: "blob",
      });
      setSignature(URL.createObjectURL(blob));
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
  const [rejectingDocId, setRejectingDocId] = useState<number | null>(null);
  const [documentRejectionReason, setDocumentRejectionReason] = useState("");

  const { data, isLoading, isError } = useQuery<{ submissions: Submission[] }>({
    queryKey: ["admin-kyc-detail", userId],
    queryFn: () => customFetch<{ submissions: Submission[] }>(`/api/admin/kyc?userId=${userId}`),
    enabled: Number.isInteger(userId) && userId > 0,
  });

  const submission = data?.submissions.find((item) => item.userId === userId);

  const updateMutation = useMutation({
    mutationFn: (payload: {
      userId: number;
      kycStatus?: string;
      kybStatus?: string;
      adminNotes?: string;
      kybOverrideReason?: string;
    }) =>
      customFetch(`/api/admin/kyc/profile/${payload.userId}`, {
        method: "PATCH",
        body: JSON.stringify({
          kycStatus: payload.kycStatus,
          kybStatus: payload.kybStatus,
          adminNotes: payload.adminNotes,
          kybOverrideReason: payload.kybOverrideReason,
        }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-kyc-detail", userId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-kyc"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-stats"] }),
        queryClient.invalidateQueries({ queryKey: getGetAdminUserDetailQueryKey(userId) }),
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

  const documentMutation = useMutation({
    mutationFn: (payload: { docId: number; status: "VERIFIED" | "REJECTED"; notes?: string }) =>
      customFetch(`/api/admin/kyc/${payload.docId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: payload.status, notes: payload.notes }),
      }),
    onSuccess: async (_result, payload) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-kyc-detail", userId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-kyc"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-stats"] }),
        queryClient.invalidateQueries({ queryKey: getGetAdminUserDetailQueryKey(userId) }),
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
      ]);
      setRejectingDocId(null);
      setDocumentRejectionReason("");
      toast({
        title: payload.status === "VERIFIED" ? "Pièce approuvée" : "Pièce rejetée",
        description: payload.status === "REJECTED" ? "Le motif a été transmis au titulaire du compte." : undefined,
      });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const confirmAction = () => {
    if (!submission || !action) return;
    const payload: {
      userId: number;
      kycStatus?: string;
      kybStatus?: string;
      adminNotes?: string;
      kybOverrideReason?: string;
    } = {
      userId: submission.userId,
    };
    if (action === "kycVerify") payload.kycStatus = "VERIFIED";
    if (action === "kycReject") {
      payload.kycStatus = "REJECTED";
      payload.adminNotes = adminNotes;
    }
    if (action === "kybVerify") {
      if (!isApproved(submission.profile.kycStatus)) return;
      payload.kybStatus = "VERIFIED";
      if (!businessDocumentsComplete) {
        if (adminNotes.trim().length < 3) return;
        payload.kybOverrideReason = adminNotes.trim();
      }
    }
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
  const identityDocumentsComplete = REQUIRED_IDENTITY_DOC_TYPES.every((type) =>
    identityDocuments.some((doc) => doc.type === type),
  );
  const missingBusinessDocuments = REQUIRED_BUSINESS_DOC_TYPES.filter((type) =>
    !businessDocuments.some((doc) => doc.type === type),
  );
  const businessDocumentsComplete = missingBusinessDocuments.length === 0;

  const renderDocumentReview = (doc: KycDoc) => (
    <div className="col-span-full mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {doc.status === "PENDING" && (
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 bg-green-600 text-xs text-white hover:bg-green-700"
            disabled={documentMutation.isPending}
            data-testid={`button-verify-document-${doc.id}`}
            onClick={() => documentMutation.mutate({ docId: doc.id, status: "VERIFIED" })}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Approuver cette pièce
          </Button>
        )}
        {doc.status === "PENDING" && (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            className="h-8 gap-1.5 text-xs"
            disabled={documentMutation.isPending}
            data-testid={`button-reject-document-${doc.id}`}
            onClick={() => {
              setRejectingDocId(doc.id);
              setDocumentRejectionReason("");
            }}
          >
            <XCircle className="h-3.5 w-3.5" />
            Rejeter cette pièce
          </Button>
        )}
      </div>
      {doc.status === "REJECTED" && doc.notes && (
        <p className="text-xs text-destructive" data-testid={`text-document-rejection-${doc.id}`}>
          Motif envoyé au titulaire : {doc.notes}
        </p>
      )}
      {rejectingDocId === doc.id && (
        <div className="space-y-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3">
          <label htmlFor={`document-rejection-reason-${doc.id}`} className="text-sm font-medium">
            Motif du rejet
          </label>
          <Textarea
            id={`document-rejection-reason-${doc.id}`}
            value={documentRejectionReason}
            onChange={(event) => setDocumentRejectionReason(event.target.value)}
            placeholder="Indiquez clairement ce que le titulaire doit corriger."
            rows={2}
            maxLength={500}
            data-testid={`input-document-rejection-reason-${doc.id}`}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={!documentRejectionReason.trim() || documentMutation.isPending}
              data-testid={`button-confirm-reject-document-${doc.id}`}
              onClick={() => documentMutation.mutate({
                docId: doc.id,
                status: "REJECTED",
                notes: documentRejectionReason.trim(),
              })}
            >
              {documentMutation.isPending ? "Enregistrement…" : "Confirmer le rejet"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={documentMutation.isPending}
              onClick={() => {
                setRejectingDocId(null);
                setDocumentRejectionReason("");
              }}
            >
              Annuler
            </Button>
          </div>
        </div>
      )}
    </div>
  );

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
                  <KycDocumentActions docId={doc.id} fileName={doc.fileName} />
                </div>
                {renderDocumentReview(doc)}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Chaque pièce peut être traitée séparément. Les actions globales approuvent ou rejettent toutes les pièces requises du dossier.
          </p>
          {!isApproved(submission.profile.kycStatus) && (
            <div className="space-y-2">
              {!identityDocumentsComplete && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Téléversez le recto, le verso et le selfie avant d’approuver le dossier KYC.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button className="gap-1.5 bg-green-600 text-white hover:bg-green-700" disabled={!identityDocumentsComplete || updateMutation.isPending} onClick={() => setAction("kycVerify")}>
                  <CheckCircle2 className="h-3.5 w-3.5" />Valider KYC
                </Button>
                {submission.profile.kycStatus !== "REJECTED" && (
                  <Button variant="destructive" className="gap-1.5" disabled={updateMutation.isPending} onClick={() => setAction("kycReject")}>
                    <XCircle className="h-3.5 w-3.5" />Rejeter KYC
                  </Button>
                )}
              </div>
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
            <div className="sm:col-span-2">
              <span className="text-muted-foreground">Site web</span>
              {submission.profile.businessWebsite ? (
                <a href={submission.profile.businessWebsite} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 break-all font-medium text-primary hover:underline">
                  {submission.profile.businessWebsite}<ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              ) : <p className="font-medium">—</p>}
            </div>
            <div className="sm:col-span-2">
              <span className="text-muted-foreground">Description</span>
              <p className="mt-0.5 whitespace-pre-wrap break-words rounded bg-muted/50 p-2 text-xs font-medium leading-relaxed">
                {submission.profile.businessDescription || "—"}
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {businessDocuments.length === 0 && <p className="text-sm text-muted-foreground">Aucun document d’entreprise envoyé.</p>}
            {businessDocuments.map((doc) => (
              <div key={doc.id} className="grid min-w-0 gap-2 rounded-lg bg-muted/50 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-center">
                <span className="min-w-0 break-words text-sm font-medium">{DOC_LABELS[doc.type] ?? doc.type}</span>
                <div className="flex min-w-0 flex-col items-start gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
                  <StatusBadge status={doc.status} />
                  <KycDocumentActions docId={doc.id} fileName={doc.fileName} />
                </div>
                {renderDocumentReview(doc)}
              </div>
            ))}
          </div>
          {submission.profile.hasSignature && <SignatureViewer userId={submission.userId} />}
          {!businessDocumentsComplete && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Pièces absentes : {missingBusinessDocuments.map((type) => DOC_LABELS[type]).join(", ")}.
              {isApproved(submission.profile.kybStatus)
                ? " Le statut vérifié est conservé pendant l’ajout de l’attestation."
                : " Vous pouvez poursuivre par dérogation avec un motif."}
            </p>
          )}
          {!isApproved(submission.profile.kybStatus) && (
            <div className="space-y-2">
              {!isApproved(submission.profile.kycStatus) && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Approuvez le KYC avant d’activer le KYB.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  className="gap-1.5 bg-green-600 text-white hover:bg-green-700"
                  disabled={!isApproved(submission.profile.kycStatus) || updateMutation.isPending}
                  onClick={() => {
                    setAdminNotes("");
                    setAction("kybVerify");
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />Valider KYB
                </Button>
                {submission.profile.kybStatus !== "NOT_STARTED" && submission.profile.kybStatus !== "REJECTED" && (
                  <Button variant="destructive" className="gap-1.5" disabled={updateMutation.isPending} onClick={() => setAction("kybReject")}>
                    <XCircle className="h-3.5 w-3.5" />Rejeter KYB
                  </Button>
                )}
              </div>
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
            <p className="text-sm text-muted-foreground">
              {action === "kycVerify" || action === "kycReject"
                ? "Cette action mettra à jour toutes les pièces du dossier KYC."
                : action === "kybVerify" && !businessDocumentsComplete
                  ? "Les pièces présentes seront validées. Les pièces absentes resteront à transmettre et la dérogation sera conservée dans la note admin."
                  : "Cette action mettra à jour tous les documents du dossier KYB."}
            </p>
            {(action === "kycReject" || action === "kybReject" ||
              (action === "kybVerify" && !businessDocumentsComplete)) && (
              <label htmlFor="admin-kyc-action-reason" className="block text-sm font-medium">
                {action === "kybVerify" ? "Motif obligatoire de la dérogation" : "Motif du rejet"}
              </label>
            )}
            {(action === "kycReject" || action === "kybReject" ||
              (action === "kybVerify" && !businessDocumentsComplete)) && (
              <Textarea
                id="admin-kyc-action-reason"
                placeholder={action === "kybVerify"
                  ? "Expliquez pourquoi vous activez le KYB sans toutes les pièces."
                  : "Motif du rejet (il sera appliqué à chaque pièce)…"}
                value={adminNotes}
                onChange={(event) => setAdminNotes(event.target.value)}
                rows={3}
                maxLength={500}
              />
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setAction(null)}>Annuler</Button>
              <Button
                className={(action === "kycVerify" || action === "kybVerify") ? "bg-green-600 text-white hover:bg-green-700" : ""}
                variant={(action === "kycReject" || action === "kybReject") ? "destructive" : "default"}
                disabled={
                  ((action === "kycReject" || action === "kybReject") && !adminNotes.trim()) ||
                  (action === "kycVerify" && !identityDocumentsComplete) ||
                  (action === "kybVerify" && !isApproved(submission.profile.kycStatus)) ||
                  (action === "kybVerify" && !businessDocumentsComplete && adminNotes.trim().length < 3) ||
                  updateMutation.isPending
                }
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
