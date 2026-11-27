import { useState } from "react";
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

interface KycDocumentFile {
  fileData: string | null;
  fileName: string | null;
}

interface PreviewFile {
  src: string;
  fileName: string;
  kind: "image" | "pdf" | "download";
}

function getSafeFileName(fileName: string | null, fallback: string) {
  return (fileName || fallback).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || fallback;
}

function dataUrlToBlob(dataUrl: string) {
  const commaIndex = dataUrl.indexOf(",");
  if (!dataUrl.toLowerCase().startsWith("data:") || commaIndex < 0) {
    throw new Error("Unsupported document data");
  }

  const metadata = dataUrl.slice(5, commaIndex);
  const [mimeType = "application/octet-stream", ...parameters] = metadata.split(";");
  const content = dataUrl.slice(commaIndex + 1);

  if (parameters.some((parameter) => parameter.toLowerCase() === "base64")) {
    const binary = atob(content.replace(/\s/g, ""));
    const chunks: Uint8Array[] = [];
    const chunkSize = 0x8000;
    for (let offset = 0; offset < binary.length; offset += chunkSize) {
      const segment = binary.slice(offset, offset + chunkSize);
      const bytes = new Uint8Array(segment.length);
      for (let index = 0; index < segment.length; index += 1) {
        bytes[index] = segment.charCodeAt(index);
      }
      chunks.push(bytes);
    }
    return new Blob(chunks, { type: mimeType });
  }

  return new Blob([decodeURIComponent(content)], { type: mimeType });
}

function downloadFile(fileData: string, fileName: string) {
  const url = URL.createObjectURL(dataUrlToBlob(fileData));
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

  const fetchFile = async () => {
    const result = await customFetch<KycDocumentFile>(`/api/admin/kyc/doc/${docId}/file`);
    if (!result.fileData) {
      throw new Error("Document indisponible");
    }
    return {
      src: result.fileData,
      fileName: getSafeFileName(result.fileName ?? fileName, `document-kyc-${docId}`),
    };
  };

  const handleView = async () => {
    setBusyAction("view");
    try {
      const file = await fetchFile();
      const mimeType = file.src.match(/^data:([^;,]+)/i)?.[1]?.toLowerCase() ?? "";
      const kind = mimeType.startsWith("image/")
        ? "image"
        : mimeType === "application/pdf" || /\.pdf$/i.test(file.fileName)
          ? "pdf"
          : "download";
      setPreview({ ...file, kind });
    } catch {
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
      downloadFile(file.src, file.fileName);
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
