import { useCallback, useEffect, useRef, useState } from "react";
import {
  setAdminPanelAccessPinPromptHandler,
  type AdminPanelAccessPinVerifier,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface PendingPinPrompt {
  verify: AdminPanelAccessPinVerifier;
  resolve: (token: string | null) => void;
}

export function AdminPanelPinPrompt() {
  const [active, setActive] = useState<PendingPinPrompt | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeRef = useRef<PendingPinPrompt | null>(null);
  const queueRef = useRef<PendingPinPrompt[]>([]);
  const isSubmittingRef = useRef(false);

  const finishPrompt = useCallback((request: PendingPinPrompt, token: string | null) => {
    if (activeRef.current !== request) return;
    request.resolve(token);
    const next = queueRef.current.shift() ?? null;
    activeRef.current = next;
    setActive(next);
    setPin("");
    setError("");
    setIsSubmitting(false);
    isSubmittingRef.current = false;
  }, []);

  const promptForPin = useCallback((verify: AdminPanelAccessPinVerifier) => (
    new Promise<string | null>((resolve) => {
      const request = { verify, resolve };
      queueRef.current.push(request);
      if (!activeRef.current) {
        activeRef.current = queueRef.current.shift() ?? null;
        setActive(activeRef.current);
        setPin("");
        setError("");
      }
    })
  ), []);

  useEffect(() => {
    setAdminPanelAccessPinPromptHandler(promptForPin);
    return () => {
      setAdminPanelAccessPinPromptHandler(null);
      activeRef.current?.resolve(null);
      for (const request of queueRef.current.splice(0)) request.resolve(null);
      activeRef.current = null;
    };
  }, [promptForPin]);

  const verifyPin = async (candidatePin: string) => {
    const request = activeRef.current;
    if (!request || !/^\d{4}$/.test(candidatePin) || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      const token = await request.verify(candidatePin);
      finishPrompt(request, token);
    } catch (verificationError) {
      if (activeRef.current !== request) return;
      setPin("");
      setError(
        verificationError instanceof Error
          ? verificationError.message
          : "Impossible de vérifier le code.",
      );
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const closePrompt = (open: boolean) => {
    if (!open && activeRef.current) {
      finishPrompt(activeRef.current, null);
    }
  };

  return (
    <Dialog open={Boolean(active)} onOpenChange={closePrompt}>
      <DialogContent aria-describedby={undefined} data-testid="admin-panel-pin-dialog">
        <DialogHeader>
          <DialogTitle>Accès au panneau administrateur</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Input
            autoFocus
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={4}
            disabled={isSubmitting}
            value={pin}
            onChange={(event) => {
              const nextPin = event.target.value.replace(/\D/g, "").slice(0, 4);
              setPin(nextPin);
              setError("");
              if (nextPin.length === 4) void verifyPin(nextPin);
            }}
            aria-label="Code PIN administrateur à 4 chiffres"
            aria-invalid={Boolean(error)}
            data-testid="input-admin-panel-pin"
          />
          {error ? (
            <p className="text-sm text-destructive" role="alert" data-testid="admin-panel-pin-error">
              {error}
            </p>
          ) : isSubmitting ? (
            <p className="text-sm text-muted-foreground" role="status" data-testid="admin-panel-pin-status">
              Vérification…
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => closePrompt(false)}
              disabled={isSubmitting}
              data-testid="button-cancel-admin-panel-pin"
            >
              Annuler
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
