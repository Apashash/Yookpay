import { useEffect, useState } from "react";
import { customFetch } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Download, Eye, FileText, Loader2 } from "lucide-react";

interface PreviewFile {
  src: string;
  fileName: string;
  kind: "image" | "pdf" | "download";
}

function getSafeFileName(fileName: string | null, fallback: string) {
  return (fileName || fallback).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || fallback;
}

function downloadFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function KycDocumentActions({
  docId,
  fileName,
}: {
  docId: number;
  fileName: string | null;
}) {
  const [busyAction, setBusyAction] = useState<"view" | "download" | null>(null);
  const [preview, setPreview] = useState<PreviewFile | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    const src = preview?.src;
    return () => {
      if (src?.startsWith("blob:")) URL.revokeObjectURL(src);
    };
  }, [preview?.src]);

  const fetchFile = async () => {
    const blob = await customFetch<Blob>(`/api/admin/kyc/doc/${docId}/file`, {
      responseType: "blob",
    });
    return {
      blob,
      fileName: getSafeFileName(fileName, `document-kyc-${docId}`),
    };
  };

  const handleView = async () => {
    const safeFileName = getSafeFileName(fileName, `document-kyc-${docId}`);
    const pdfWindow = /\.pdf$/i.test(safeFileName)
      ? window.open("about:blank", "_blank")
      : null;
    if (pdfWindow) {
      pdfWindow.opener = null;
      pdfWindow.document.title = "Ouverture du PDF";
      pdfWindow.document.body.textContent = "Chargement du document…";
    }

    setBusyAction("view");
    try {
      const file = await fetchFile();
      const mimeType = file.blob.type.toLowerCase();
      const isPdf = mimeType === "application/pdf" || /\.pdf$/i.test(file.fileName);
      const src = URL.createObjectURL(
        isPdf && mimeType !== "application/pdf"
          ? new Blob([file.blob], { type: "application/pdf" })
          : file.blob,
      );

      if (isPdf && pdfWindow && !pdfWindow.closed) {
        pdfWindow.location.replace(src);
        window.setTimeout(() => URL.revokeObjectURL(src), 30 * 60 * 1000);
        return;
      }

      pdfWindow?.close();
      const kind = mimeType.startsWith("image/") ? "image" : isPdf ? "pdf" : "download";
      setPreview({ src, fileName: file.fileName, kind });
    } catch {
      pdfWindow?.close();
      toast({
        title: "Impossible d’ouvrir le document",
        description: "Vérifiez votre connexion puis réessayez.",
        variant: "destructive",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownload = async () => {
    setBusyAction("download");
    try {
      const file = await fetchFile();
      downloadFile(file.blob, file.fileName);
    } catch {
      toast({
        title: "Impossible de télécharger le document",
        description: "Vérifiez votre connexion puis réessayez.",
        variant: "destructive",
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={handleView}
          disabled={busyAction !== null}
          data-testid={`button-view-document-${docId}`}
        >
          {busyAction === "view" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
          Voir
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-xs"
          onClick={handleDownload}
          disabled={busyAction !== null}
          data-testid={`button-download-document-${docId}`}
        >
          {busyAction === "download" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Télécharger
        </Button>
      </div>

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
                L’aperçu n’est pas disponible pour ce format. Utilisez le bouton « Télécharger » sur la fiche.
              </p>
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
