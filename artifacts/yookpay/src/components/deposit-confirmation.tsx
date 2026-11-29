import {
  Check,
  Clock3,
  ExternalLink,
  Info,
  LockKeyhole,
  QrCode,
  ShieldCheck,
  Smartphone,
  XCircle,
  CircleCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";

type DepositStatus = "PENDING" | "SUCCESS" | "FAILED";

interface DepositPendingResult {
  transaction: { id: number; amount: number; currency: string; status: string };
  flow?: string;
  smsLink?: string | null;
  pending?: boolean;
  message?: string;
  actionLinks?: Array<{ label: string; url: string }>;
  qrCodeDataUrl?: string | null;
}

interface DepositConfirmationProps {
  pendingResult: DepositPendingResult;
  pollStatus: DepositStatus;
  failureReason: string | null;
  timeLeft: number;
  operator: string;
  qmoneyOtp: string;
  qmoneyConfirming: boolean;
  qmoneyConfirmed: boolean;
  onQmoneyOtpChange: (value: string) => void;
  onConfirmQmoneyOtp: () => void;
  onNavigate: (path: string) => void;
}

function formatMMSS(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function DepositConfirmation({
  pendingResult,
  pollStatus,
  failureReason,
  timeLeft,
  operator,
  qmoneyOtp,
  qmoneyConfirming,
  qmoneyConfirmed,
  onQmoneyOtpChange,
  onConfirmQmoneyOtp,
  onNavigate,
}: DepositConfirmationProps) {
  const isPending = pollStatus === "PENDING";
  const isSuccess = pollStatus === "SUCCESS";
  const heading = isSuccess
    ? "Dépôt confirmé"
    : pollStatus === "FAILED"
      ? "Dépôt échoué"
      : "Confirmation en attente";
  const description = isSuccess
    ? "Votre wallet a été crédité avec succès."
    : pollStatus === "FAILED"
      ? failureReason && (failureReason.toLowerCase().includes("solde") || failureReason.toLowerCase().includes("insufficient") || failureReason.toLowerCase().includes("balance") || failureReason.toLowerCase().includes("fonds") || failureReason.toLowerCase().includes("funds"))
        ? "Solde insuffisant sur votre compte Mobile Money. Rechargez votre compte et réessayez."
        : failureReason
          ? `Transaction refusée par l'opérateur : ${failureReason}. Votre wallet n'a pas été débité.`
          : "La transaction a été refusée par l'opérateur. Votre wallet n'a pas été débité."
      : "Une dernière étape auprès de votre opérateur.";
  const statusClasses = isSuccess
    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
    : pollStatus === "FAILED"
      ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
      : "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300";
  const StatusIcon = isSuccess ? CircleCheck : pollStatus === "FAILED" ? XCircle : Clock3;
  const phoneInstructions = pendingResult.flow === "OTP";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-ink">Votre dépôt</p>
        <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
          {heading}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(270px,0.85fr)]">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card">
          <div className={`border-b px-5 py-5 sm:px-7 sm:py-6 ${isPending ? "border-amber-200/70 bg-primary-soft/35 dark:border-amber-900/70" : statusClasses}`}>
            <div className="flex items-start gap-4">
              <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border bg-card ${statusClasses}`}>
                <StatusIcon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold ${statusClasses}`}
                    data-testid="status-deposit"
                    aria-live="polite"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {isSuccess ? "Confirmé" : pollStatus === "FAILED" ? "Échoué" : "En attente"}
                  </span>
                  {isPending && <span className="text-xs text-muted-foreground">Mise à jour automatique active</span>}
                </div>
                <h2 className="mt-2 text-lg font-semibold leading-snug tracking-tight sm:text-xl">
                  {isPending ? "Suivez la demande de votre opérateur" : heading}
                </h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  {isPending ? "Confirmez la demande sur votre téléphone pour créditer votre wallet." : description}
                </p>
              </div>
            </div>

            {isPending ? (
              <div className="mt-5 flex flex-col gap-3 rounded-xl border border-border/70 bg-card/85 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-primary-soft text-primary-ink">
                    <Clock3 className="h-[18px] w-[18px]" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Temps restant pour confirmer</p>
                    <p className="mt-0.5 font-mono text-2xl font-semibold leading-none tabular-nums tracking-tight" data-testid="text-deposit-countdown">
                      {formatMMSS(timeLeft)}
                    </p>
                  </div>
                </div>
                <div className="flex max-w-[270px] items-start gap-2 border-t border-border/70 pt-3 text-xs leading-relaxed text-muted-foreground sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" aria-hidden="true" />
                  Vous pouvez quitter cette page. Le suivi continue en arrière-plan.
                </div>
              </div>
            ) : (
              <div className="mt-5 flex items-center gap-2 rounded-xl border border-border/70 bg-card/80 px-4 py-3 text-sm text-muted-foreground">
                {isSuccess ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Info className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                )}
                {isSuccess ? "La confirmation a été reçue par l’opérateur." : "Aucun montant n’a été débité de votre wallet."}
              </div>
            )}
          </div>

          {isPending && (
            <div className="space-y-4 p-5 sm:p-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Prochaine étape</p>
                <h3 className="mt-1 text-base font-semibold">
                  {pendingResult.flow === "WAVE" ? "Finalisez avec Wave" : pendingResult.flow === "QMONEY" ? "Confirmez avec QMoney" : `Confirmez avec ${operator || "votre opérateur"}`}
                </h3>
              </div>

              {pendingResult.smsLink && (
                <div className="rounded-xl border border-border bg-background p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-primary-ink">
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">
                        {pendingResult.flow === "WAVE" ? "Finalisez dans l’application Wave" : "Continuez avec l’opérateur"}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {pendingResult.flow === "WAVE" ? "Ouvrez le lien de paiement pour finaliser votre dépôt." : "Ouvrez le lien sécurisé ci-dessous pour terminer le paiement."}
                      </p>
                    </div>
                  </div>
                  <a
                    href={pendingResult.smsLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:brightness-[0.97]"
                    data-testid="link-provider-payment"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    {pendingResult.flow === "WAVE" ? "Payer avec Wave" : "Continuer le paiement"}
                  </a>
                </div>
              )}

              {pendingResult.flow === "SOFTPAY" && (
                <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold">Paiement Mobile Money en cours</p>
                    <p className="mt-1 text-sm leading-relaxed">
                      {pendingResult.message ?? "Confirmez la demande sur votre téléphone. Le statut se met à jour automatiquement."}
                    </p>
                  </div>
                </div>
              )}

              {pendingResult.flow === "QMONEY" && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300 sm:p-5">
                  <div className="flex items-start gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-card text-primary-ink">
                      <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Confirmez avec votre code QMoney</p>
                      {qmoneyConfirmed ? (
                        <p className="mt-1 text-sm leading-relaxed">Code transmis. La page vérifie le résultat auprès de l’opérateur.</p>
                      ) : (
                        <p className="mt-1 text-sm leading-relaxed">Saisissez le code reçu de QMoney pour confirmer cette transaction.</p>
                      )}
                    </div>
                  </div>
                  {!qmoneyConfirmed && (
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <Input
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={qmoneyOtp}
                        onChange={(event) => onQmoneyOtpChange(event.target.value)}
                        placeholder="Code QMoney"
                        aria-label="Code de confirmation QMoney"
                        data-testid="input-qmoney-otp"
                        className="min-w-0 bg-card"
                      />
                      <Button
                        type="button"
                        onClick={onConfirmQmoneyOtp}
                        disabled={!qmoneyOtp.trim() || qmoneyConfirming}
                        className="shrink-0"
                        data-testid="button-confirm-qmoney-otp"
                      >
                        {qmoneyConfirming ? "Confirmation…" : "Confirmer"}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {!pendingResult.smsLink && pendingResult.flow === "STANDARD" && (
                <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold">Confirmation Mobile Money requise</p>
                    <p className="mt-1 text-sm leading-relaxed">Vous allez recevoir une invitation SMS ou USSD de votre opérateur. Confirmez pour finaliser le dépôt.</p>
                  </div>
                </div>
              )}

              {!pendingResult.smsLink && phoneInstructions && (
                <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold">Transaction Orange Money en attente</p>
                    <p className="mt-1 text-sm leading-relaxed">Vous recevrez une notification sur votre téléphone. Entrez votre code PIN pour confirmer la transaction.</p>
                    <p className="mt-2 text-xs opacity-80">Si vous ne recevez pas la notification, composez le code USSD de votre opérateur pour confirmer manuellement.</p>
                  </div>
                </div>
              )}

              {pendingResult.qrCodeDataUrl && (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-card text-primary-ink">
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Paiement par QR</p>
                      <p className="mt-1 text-xs text-muted-foreground">Scannez depuis l’application Mobile Money.</p>
                    </div>
                  </div>
                  <img
                    src={pendingResult.qrCodeDataUrl}
                    alt="QR code de paiement Mobile Money"
                    className="h-40 w-40 rounded-lg bg-white p-2"
                    data-testid="img-deposit-qr"
                  />
                </div>
              )}

              {Boolean(pendingResult.actionLinks?.length) && (
                <div className="flex flex-wrap gap-2">
                  {pendingResult.actionLinks?.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:brightness-[0.97]"
                      data-testid="link-provider-action"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      {link.label}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {!isPending && (
            <div className="flex flex-col gap-2 p-5 sm:flex-row sm:p-7">
              <Button type="button" onClick={() => onNavigate("/dashboard")} className="min-h-10" data-testid="button-deposit-return-dashboard">
                Retour au tableau de bord
              </Button>
              <Button type="button" variant="outline" onClick={() => onNavigate("/transactions")} className="min-h-10" data-testid="button-deposit-view-transactions">
                Voir mes transactions
              </Button>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Récapitulatif</p>
                <p className="mt-2 text-2xl font-semibold leading-none tracking-tight tabular-nums" data-testid="text-deposit-amount">
                  {formatCurrency(pendingResult.transaction.amount, pendingResult.transaction.currency)}
                </p>
              </div>
              <span className="rounded-lg bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-ink">Dépôt</span>
            </div>
            <div className="my-5 border-t border-dashed border-border" />
            <dl className="space-y-3.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Statut</dt>
                <dd className="font-medium">{isSuccess ? "Confirmé" : pollStatus === "FAILED" ? "Échoué" : "En attente"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Opérateur</dt>
                <dd className="text-right font-medium">{operator || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Montant</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(pendingResult.transaction.amount, pendingResult.transaction.currency)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-border/80 bg-muted/35 p-4">
            <div className="flex gap-3">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-card text-primary-ink">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold">Paiement protégé</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Ne partagez jamais votre code secret. YookPay ne vous le demandera pas.</p>
              </div>
            </div>
          </section>
        </aside>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <LockKeyhole className="h-3 w-3" aria-hidden="true" />
        Vos informations sont sécurisées
      </div>
    </div>
  );
}
