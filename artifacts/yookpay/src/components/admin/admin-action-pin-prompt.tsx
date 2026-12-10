import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  setAdminActionPinPromptHandler,
  type AdminActionPinVerifier,
} from "@workspace/api-client-react";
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

interface PendingActionPinPrompt {
  verify: AdminActionPinVerifier;
  resolve: (token: string | null) => void;
}

export function AdminActionPinPrompt() {
  const [active, setActive] = useState<PendingActionPinPrompt | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeRef = useRef<PendingActionPinPrompt | null>(null);
  const queueRef = useRef<PendingActionPinPrompt[]>([]);

  const finishPrompt = useCallback((request: PendingActionPinPrompt, token: string | null) => {
    if (activeRef.current !== request) return;
    request.resolve(token);
    const next = queueRef.current.shift() ?? null;
    activeRef.current = next;
    setActive(next);
    setPin("");
    setError("");
    setIsSubmitting(false);
  }, []);

  const promptForPin = useCallback((verify: AdminActionPinVerifier) => (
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
    setAdminActionPinPromptHandler(promptForPin);
    return () => {
      setAdminActionPinPromptHandler(null);
      activeRef.current?.resolve(null);
      for (const request of queueRef.current.splice(0)) request.resolve(null);
      activeRef.current = null;
    };
  }, [promptForPin]);

  const submitPin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const request = activeRef.current;
    if (!request || !/^\d{4}$/.test(pin) || isSubmitting) return;

    setIsSubmitting(true);
    setError("");
    try {
      const token = await request.verify(pin);
      finishPrompt(request, token);
    } catch (verificationError) {
      if (activeRef.current !== request) return;
      const message = verificationError instanceof Error
        ? verificationError.message
        : "Impossible de vérifier le code.";
      setPin("");
      setError(message);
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
      <DialogContent data-testid="admin-action-pin-dialog">
        <DialogHeader>
          <DialogTitle>Confirmer l’action administrateur</DialogTitle>
          <DialogDescription>
            Entrez le code à 4 chiffres pour autoriser cette action. Le code ne sera pas enregistré dans le navigateur.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submitPin}>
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
              setPin(event.target.value.replace(/\D/g, "").slice(0, 4));
              setError("");
            }}
            aria-label="Code administrateur à 4 chiffres"
            aria-invalid={Boolean(error)}
            data-testid="input-admin-action-pin"
          />
          {error ? (
            <p className="text-sm text-destructive" role="alert" data-testid="admin-action-pin-error">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => closePrompt(false)}
              disabled={isSubmitting}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={pin.length !== 4 || isSubmitting}
              data-testid="button-confirm-admin-action-pin"
            >
              {isSubmitting ? "Vérification…" : "Confirmer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
