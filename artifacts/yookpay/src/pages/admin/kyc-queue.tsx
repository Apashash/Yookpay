import { useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { User, Eye, ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE = 30;

interface KycDoc {
  id: number; userId: number; type: string; status: string;
  fileName: string | null; notes: string | null; createdAt: string; updatedAt: string;
}

interface KycProfile {
  id: number; fullName: string | null; dateOfBirth: string | null;
  docType: string | null; docNumber: string | null; kycStatus: string;
  businessDescription: string | null; businessWebsite: string | null;
  businessCategory: string | null; businessType: string | null;
  niuNumber: string | null; rccmNumber: string | null;
  kybStatus: string; adminNotes: string | null; hasSignature: boolean;
  createdAt: string; updatedAt: string;
}

interface Submission {
  userId: number; userName: string; userEmail: string;
  profile: KycProfile; documents: KycDoc[];
}

const isApproved = (s: string) => s === "VERIFIED" || s === "APPROVED";

export default function AdminKycQueue() {
  const search = useSearch();
  const requestedUserId = new URLSearchParams(search).get("userId");
  const targetUserId = requestedUserId && /^\d+$/.test(requestedUserId) && Number(requestedUserId) > 0
    ? Number(requestedUserId) : null;
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "VERIFIED" | "REJECTED">("PENDING");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<{ submissions: Submission[] }>({
    queryKey: ["admin-kyc", targetUserId],
    queryFn: () => customFetch<{ submissions: Submission[] }>(
      targetUserId ? `/api/admin/kyc?userId=${targetUserId}` : "/api/admin/kyc",
    ),
  });

  useEffect(() => {
    setFilter(targetUserId ? "ALL" : "PENDING");
    setPage(1);
  }, [targetUserId]);

  const submissions = data?.submissions ?? [];
  const filtered = submissions.filter((s) => {
    if (filter === "ALL") return true;
    if (filter === "VERIFIED") return isApproved(s.profile.kycStatus) || isApproved(s.profile.kybStatus);
    return s.profile.kycStatus === filter || s.profile.kybStatus === filter;
  });

  const totalPages  = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated   = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const pendingCount   = submissions.filter((s) => s.profile.kycStatus === "PENDING" || s.profile.kybStatus === "PENDING").length;
  const verifiedCount  = submissions.filter((s) => isApproved(s.profile.kycStatus) && isApproved(s.profile.kybStatus)).length;
  const rejectedCount  = submissions.filter((s) => s.profile.kycStatus === "REJECTED" || s.profile.kybStatus === "REJECTED").length;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">File KYC / KYB</h1>
        <p className="text-muted-foreground mt-1">Dossiers de vérification soumis par les utilisateurs.</p>
        {targetUserId && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-muted-foreground">
              Dossier de {data?.submissions[0]?.userName ?? `l’utilisateur ${targetUserId}`}
            </span>
            <Link href={`/admin/users/${targetUserId}`} className="text-primary-ink underline underline-offset-4">
              Retour au compte
            </Link>
            <Link href="/admin/kyc" className="text-primary-ink underline underline-offset-4">
              Tous les dossiers
            </Link>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {([["PENDING", "En attente", pendingCount], ["ALL", "Tous", submissions.length], ["VERIFIED", "Vérifiés", verifiedCount], ["REJECTED", "Rejetés", rejectedCount]] as const).map(([f, label, count]) => (
          <Button key={f} variant={filter === f ? "default" : "outline"} size="sm" onClick={() => { setFilter(f); setPage(1); }} className="gap-1.5">
            {label}
            <Badge variant="secondary" className={`ml-1 text-xs ${filter === f ? "bg-white/20 text-white" : ""}`}>{count}</Badge>
          </Button>
        ))}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-lg" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          {targetUserId && filter === "ALL"
            ? "Aucun dossier KYC/KYB soumis pour cet utilisateur."
            : filter === "PENDING" ? "Aucun dossier en attente." : "Aucun dossier dans cette catégorie."}
        </div>
      ) : (
        <div className="space-y-3">
          {paginated.map((s) => (
            <Card key={s.userId}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <User className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="break-words font-semibold">{s.userName}</p>
                    <p className="break-all text-sm text-muted-foreground">{s.userEmail}</p>
                  </div>
                  <Button asChild size="sm" variant="outline" className="gap-1.5 shrink-0">
                    <Link href={`/admin/kyc/${s.userId}`}>
                      <Eye className="h-3.5 w-3.5" />
                      Détails
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between gap-2 pb-2">
          <p className="text-xs text-muted-foreground">
            {(currentPage - 1) * PAGE_SIZE + 1} à {Math.min(currentPage * PAGE_SIZE, filtered.length)} sur {filtered.length} dossier{filtered.length > 1 ? "s" : ""}
          </p>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline" size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs font-medium px-2">{currentPage} / {totalPages}</span>
              <Button
                variant="outline" size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
