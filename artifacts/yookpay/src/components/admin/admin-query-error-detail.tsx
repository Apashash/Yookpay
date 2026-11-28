import { AlertTriangle } from "lucide-react";
import { useLanguage } from "@/components/language-provider";

interface AdminQueryErrorDetailProps {
  error: unknown;
  endpoint: string;
}

function readHttpStatus(error: unknown): number | null {
  if (!error || typeof error !== "object") return null;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599
    ? status
    : null;
}

function readErrorName(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const name = (error as { name?: unknown }).name;
  return typeof name === "string" ? name : null;
}

function readApiErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const data = (error as { data?: unknown }).data;
  if (!data || typeof data !== "object") return null;
  const code = (data as { error?: unknown }).error;
  return typeof code === "string" ? code : null;
}

function explainFailure(
  status: number | null,
  errorName: string | null,
  errorCode: string | null,
  language: "fr" | "en",
) {
  if (errorName === "ResponseParseError") {
    return language === "fr"
      ? "L’API a répondu, mais son format de réponse est invalide."
      : "The API responded, but its response format is invalid.";
  }

  if (status === null) {
    return language === "fr"
      ? "Aucune réponse HTTP reçue. Vérifiez la connexion au réseau et à l’API."
      : "No HTTP response received. Check the network and API connection.";
  }

  if (status === 401) {
    return language === "fr"
      ? "Session non reconnue ou expirée. Déconnectez-vous puis reconnectez-vous."
      : "Session not recognized or expired. Sign out and sign in again.";
  }
  if (status === 403) {
    if (errorCode === "AdminMfaRequired") {
      return language === "fr"
        ? "La validation en deux étapes est requise pour ce compte administrateur."
        : "Two-step verification is required for this administrator account.";
    }
    return language === "fr"
      ? "Accès refusé pour cette session."
      : "Access denied for this session.";
  }
  if (status === 404) {
    return language === "fr"
      ? "Route API introuvable. La version publiée peut être incomplète."
      : "API route not found. The published version may be incomplete.";
  }
  if (status === 429) {
    return language === "fr"
      ? "Trop de requêtes. Attendez un instant avant de réessayer."
      : "Too many requests. Wait a moment before trying again.";
  }
  if (status >= 500) {
    return language === "fr"
      ? "Erreur interne de l’API. Le détail technique reste masqué."
      : "Internal API error. Technical details are hidden.";
  }

  return language === "fr"
    ? "L’API a refusé la requête."
    : "The API rejected the request.";
}

export function AdminQueryErrorDetail({ error, endpoint }: AdminQueryErrorDetailProps) {
  const { language } = useLanguage();
  const status = readHttpStatus(error);
  const errorName = readErrorName(error);
  const errorCode = readApiErrorCode(error);
  const fr = language === "fr";

  return (
    <div className="w-full max-w-xl rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-left">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm text-foreground">
            {explainFailure(status, errorName, errorCode, language)}
          </p>
          <p className="mt-1 break-all font-mono text-xs text-muted-foreground" aria-label={fr ? "Diagnostic de la requête" : "Request diagnostic"}>
            GET {endpoint} · {status === null ? (fr ? "Aucune réponse HTTP" : "No HTTP response") : `HTTP ${status}`}
          </p>
        </div>
      </div>
    </div>
  );
}
