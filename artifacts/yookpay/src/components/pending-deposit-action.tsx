import { useEffect, useState } from "react";
import { customFetch } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExternalLink } from "lucide-react";

export const PENDING_DEPOSIT_ACTIONS_KEY = "yookpay.pending-deposit-actions";

type PendingDepositActionHandoff = {
  transactionId: number;
  flow?: string;
  smsLink?: string;
  actionLinks: Array<{ label: string; url: string }>;
  qrCodeDataUrl?: string;
};

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function readHandoff(raw: string): PendingDepositActionHandoff | null {
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (!Number.isSafeInteger(value.transactionId) || Number(value.transactionId) <= 0) {
      return null;
    }

    const actionLinks = Array.isArray(value.actionLinks)
      ? value.actionLinks.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const link = item as Record<string, unknown>;
          if (!isHttpsUrl(link.url)) return [];
          return [{
            label: typeof link.label === "string" && link.label.trim()
              ? link.label.trim().slice(0, 80)
              : "Continuer avec l’opérateur",
            url: link.url,
          }];
        })
      : [];
    const smsLink = isHttpsUrl(value.smsLink) ? value.smsLink : undefined;
    const qrCodeDataUrl =
      typeof value.qrCodeDataUrl === "string" &&
      value.qrCodeDataUrl.length <= 2_000_000 &&
      /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(value.qrCodeDataUrl)
        ? value.qrCodeDataUrl
        : undefined;
    const flow = typeof value.flow === "string" ? value.flow : undefined;

    if (!smsLink && !actionLinks.length && !qrCodeDataUrl && flow !== "QMONEY") {
      return null;
    }

    return {
      transactionId: Number(value.transactionId),
      flow,
      smsLink,
      actionLinks,
      qrCodeDataUrl,
    };
  } catch {
    return null;
  }
}

export function PendingDepositActionDialog() {
  const { toast } = useToast();
  const [handoff, setHandoff] = useState<PendingDepositActionHandoff | null>(null);
  const [qmoneyOtp, setQmoneyOtp] = useState("");
  const [qmoneyConfirming, setQmoneyConfirming] = useState(false);
  const [qmoneyConfirmed, setQmoneyConfirmed] = useState(false);

  useEffect(() => {
    const raw = window.sessionStorage.getItem(PENDING_DEPOSIT_ACTIONS_KEY);
    if (!raw) return;
    window.sessionStorage.removeItem(PENDING_DEPOSIT_ACTIONS_KEY);
    const parsed = readHandoff(raw);
    if (parsed) setHandoff(parsed);
  }, []);

  const confirmQmoneyOtp = async () => {
    if (!handoff || !qmoneyOtp.trim() || qmoneyConfirming) return;
    setQmoneyConfirming(true);
    try {
      await customFetch("/api/transactions/pixpay/qmoney/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionId: handoff.transactionId,
          otp: qmoneyOtp.trim(),
        }),
      });
      setQmoneyOtp("");
      setQmoneyConfirmed(true);
      toast({
        title: "Code QMoney envoyé",
        description: "La transaction reste en attente de confirmation de l’opérateur.",
      });
    } catch (error) {
      const message =
        (error as { error?: { message?: string } })?.error?.message ??
        (error as { message?: string })?.message ??
        "La confirmation QMoney a échoué. Vérifiez le code et réessayez.";
      toast({ title: "Confirmation impossible", description: message, variant: "destructive" });
    } finally {
      setQmoneyConfirming(false);
    }
  };

  return (
    <Dialog open={Boolean(handoff)} onOpenChange={(open) => !open && setHandoff(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle data-testid="text-pending-deposit-action-title">
            Finaliser le dépôt
          </DialogTitle>
          <DialogDescription data-testid="text-pending-deposit-action-message">
            Utilisez l’option ci-dessous pour confirmer le paiement auprès de l’opérateur.
          </DialogDescription>
        </DialogHeader>

        {handoff?.qrCodeDataUrl && (
          <div className="flex justify-center rounded-xl border bg-white p-4">
            <img
              src={handoff.qrCodeDataUrl}
              alt="Code QR pour valider le dépôt"
              className="h-56 w-56 object-contain"
              data-testid="img-pending-deposit-qr"
            />
          </div>
        )}

        {handoff && (handoff.smsLink || handoff.actionLinks.length > 0) && (
          <div className="flex flex-col gap-2">
            {handoff.smsLink && (
              <Button asChild data-testid="button-pending-deposit-sms-link">
                <a href={handoff.smsLink} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Continuer avec l’opérateur
                </a>
              </Button>
            )}
            {handoff.actionLinks.map((link, index) => (
              <Button key={link.url} variant="outline" asChild data-testid={`button-pending-deposit-action-${index}`}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  {link.label}
                </a>
              </Button>
            ))}
          </div>
        )}

        {handoff?.flow === "QMONEY" && (
          <div className="space-y-3">
            {qmoneyConfirmed ? (
              <p className="text-sm text-muted-foreground" data-testid="text-qmoney-confirmed">
                Code transmis. La transaction reste en attente de confirmation de l’opérateur.
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Saisissez le code reçu de QMoney pour confirmer cette transaction.
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={qmoneyOtp}
                    onChange={(event) => setQmoneyOtp(event.target.value)}
                    placeholder="Code QMoney"
                    aria-label="Code de confirmation QMoney"
                    data-testid="input-qmoney-confirmation-code"
                  />
                  <Button
                    type="button"
                    onClick={confirmQmoneyOtp}
                    disabled={!qmoneyOtp.trim() || qmoneyConfirming}
                    data-testid="button-confirm-qmoney-code"
                  >
                    {qmoneyConfirming ? "Confirmation…" : "Confirmer"}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setHandoff(null)}
            data-testid="button-close-pending-deposit-action"
          >
            Voir l’historique
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
