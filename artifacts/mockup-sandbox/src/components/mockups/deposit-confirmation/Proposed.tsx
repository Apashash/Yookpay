import "./_group.css";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  CircleDashed,
  Copy,
  ExternalLink,
  Headphones,
  Hourglass,
  Info,
  LockKeyhole,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  XCircle,
} from "lucide-react";

type TxStatus = "pending" | "success" | "failed";
type Provider = "Orange Money" | "QMoney" | "Wave";

const statusCopy: Record<TxStatus, { title: string; detail: string; label: string }> = {
  pending: {
    title: "Confirmez sur votre téléphone",
    detail: "Votre dépôt est lancé. Validez la demande envoyée par votre opérateur pour créditer votre wallet.",
    label: "En attente",
  },
  success: {
    title: "Dépôt confirmé",
    detail: "Le paiement a été confirmé par votre opérateur. Votre wallet a été crédité.",
    label: "Confirmé",
  },
  failed: {
    title: "Le dépôt n’a pas abouti",
    detail: "La demande a été refusée par l’opérateur. Votre wallet n’a pas été débité.",
    label: "Échoué",
  },
};

function MiniQr() {
  const modules = Array.from({ length: 169 }, (_, i) => {
    const row = Math.floor(i / 13);
    const col = i % 13;
    const inFinder = (row < 4 && col < 4) || (row < 4 && col > 8) || (row > 8 && col < 4);
    if (inFinder) {
      const r = row < 4 ? row : row - 9;
      const c = col < 4 ? col : col - 9;
      return r === 0 || r === 3 || c === 0 || c === 3 || (r === 1 && c === 1) || (r === 2 && c === 2);
    }
    return (row * 7 + col * 11 + row * col) % 5 < 2;
  });
  return (
    <svg viewBox="0 0 13 13" aria-label="QR code de démonstration" role="img" className="h-[88px] w-[88px] rounded-md bg-white p-1">
      {modules.map((on, i) => on ? <rect key={i} x={i % 13} y={Math.floor(i / 13)} width="1" height="1" fill="#27291e" /> : null)}
    </svg>
  );
}

export function Proposed() {
  const isDarkPreview = new URLSearchParams(window.location.search).get("theme") === "dark";
  const [status, setStatus] = useState<TxStatus>("pending");
  const [provider, setProvider] = useState<Provider>("Orange Money");
  const [secondsLeft, setSecondsLeft] = useState(342);
  const [otp, setOtp] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (status !== "pending") return;
    const timer = window.setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const setDemoNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  };

  const current = statusCopy[status];
  const statusTone = status === "success"
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : status === "failed"
      ? "border-rose-200 bg-rose-50 text-rose-800"
      : "border-amber-200 bg-amber-50 text-amber-900";
  const StatusIcon = status === "success" ? CheckCircle2 : status === "failed" ? XCircle : CircleDashed;
  const timerLabel = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;

  return (
    <main className={`yp-deposit min-h-[100dvh] bg-background px-4 py-5 text-foreground sm:px-7 sm:py-8 ${isDarkPreview ? "dark" : ""}`}>
      <div className="mx-auto max-w-[1060px]">
        <header className="mb-6 flex items-center justify-between gap-3 border-b border-border/70 pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              <span className="text-sm font-extrabold tracking-tight">Y</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight">YookPay</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Espace personnel <span className="px-1 text-border">/</span> Dépôt</p>
            </div>
          </div>
          <button type="button" onClick={() => setDemoNotice("Retour au tableau de bord (aperçu)")} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Tableau de bord</span>
            <span className="sm:hidden">Retour</span>
          </button>
        </header>

        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-ink">Votre dépôt</p>
            <h1 className="mt-1 text-[25px] font-semibold leading-tight tracking-[-0.035em] sm:text-[30px]">Suivez votre confirmation</h1>
            <p className="mt-1 text-sm text-muted-foreground">Une dernière étape auprès de votre opérateur.</p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1" aria-label="Choisir un état de démonstration">
            {(["pending", "success", "failed"] as TxStatus[]).map((state) => (
              <button
                type="button"
                key={state}
                onClick={() => setStatus(state)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors sm:px-3 ${status === state ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                aria-pressed={status === state}
              >
                {statusCopy[state].label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(285px,0.85fr)]">
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_8px_22px_hsl(0_0%_0%/0.035)]">
            <div className={`border-b px-5 py-5 sm:px-7 sm:py-6 ${status === "pending" ? "border-[#becd83] bg-[#d9eb97] text-[#151a0d]" : status === "success" ? "border-emerald-100 bg-emerald-50/60" : "border-rose-100 bg-rose-50/60"}`}>
              <div className="flex items-start gap-4">
                <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${status === "pending" ? "border-[#becd83] bg-[#f3f8df] text-[#596b31] dark:border-[#697a42] dark:bg-[#2d351e] dark:text-[#d9eb97]" : statusTone}`}>
                  <StatusIcon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusTone}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${status === "pending" ? "bg-amber-500" : status === "success" ? "bg-emerald-600" : "bg-rose-600"}`} />
                      {current.label}
                    </span>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold leading-snug tracking-[-0.025em] sm:text-[21px]">{current.title}</h2>
                  <p className={`mt-1 max-w-xl text-[13px] leading-relaxed ${status === "pending" ? "text-[#384326]" : "text-muted-foreground"}`}>{current.detail}</p>
                </div>
              </div>

              {status === "pending" ? (
                <div className="mt-5 flex flex-col gap-3 rounded-xl border border-border/70 bg-card/85 p-3.5 text-foreground sm:flex-row sm:items-center sm:justify-between sm:px-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-full bg-primary-soft text-primary-ink"><Hourglass className="h-[18px] w-[18px]" /></div>
                    <div>
                      <p className="text-[11px] font-medium text-muted-foreground">Temps restant pour confirmer</p>
                      <p className="mt-0.5 font-mono text-[22px] font-semibold leading-none tabular-nums tracking-tight">{timerLabel}</p>
                    </div>
                  </div>
                  <div className="flex max-w-[270px] items-start gap-2 border-t border-border/70 pt-3 text-[11px] leading-relaxed text-muted-foreground sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" />
                    Vous pouvez quitter cette page. Le suivi continue en arrière-plan.
                  </div>
                </div>
              ) : (
                <div className="mt-5 flex items-center gap-2 rounded-xl border border-border/70 bg-card/80 px-4 py-3 text-xs text-muted-foreground">
                  {status === "success" ? <Check className="h-4 w-4 text-emerald-600" /> : <Info className="h-4 w-4 text-rose-600" />}
                  {status === "success" ? "Confirmation reçue aujourd’hui à 14:32." : "Aucun montant n’a été prélevé. Vous pouvez réessayer depuis vos dépôts."}
                </div>
              )}
            </div>

            {status === "pending" && (
              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Prochaine étape</p>
                    <h3 className="mt-1 text-base font-semibold">Confirmez avec {provider}</h3>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-muted/70 p-1">
                    {(["Orange Money", "QMoney", "Wave"] as Provider[]).map((name) => (
                      <button type="button" key={name} onClick={() => setProvider(name)} className={`rounded-md px-2 py-1.5 text-[10px] font-medium transition-colors sm:px-2.5 sm:text-[11px] ${provider === name ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                        {name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-border bg-background p-4 sm:p-5">
                  {provider === "QMoney" ? (
                    <div>
                      <div className="flex items-start gap-3">
                        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-primary-ink"><LockKeyhole className="h-4 w-4" /></div>
                        <div><p className="text-sm font-semibold">Saisissez votre code OTP</p><p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">Entrez le code reçu par SMS pour confirmer la demande QMoney.</p></div>
                      </div>
                      <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setDemoNotice(otp.length >= 4 ? "Code transmis — vérification opérateur en cours (aperçu)" : "Saisissez le code reçu par SMS"); }}>
                        <input aria-label="Code OTP QMoney" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} placeholder="Ex. 482 193" className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 font-mono text-sm tracking-[0.16em] outline-none transition focus:border-primary-ink focus:ring-2 focus:ring-primary/30" />
                        <button type="submit" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:brightness-[0.97]"><Check className="h-4 w-4" />Confirmer</button>
                      </form>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-primary-ink"><Smartphone className="h-4 w-4" /></div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{provider === "Wave" ? "Finalisez dans l’application Wave" : "Validez la demande sur votre téléphone"}</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{provider === "Wave" ? "Ouvrez le lien de paiement ou scannez le QR code avec votre application." : "Une invite SMS ou USSD vient d’être envoyée au •• •• 48 21. Suivez les instructions de votre opérateur."}</p>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                    <button type="button" onClick={() => setDemoNotice(`Ouverture ${provider} (lien de démonstration)`)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-3.5 py-2.5 text-xs font-semibold text-primary-foreground transition hover:brightness-[0.97]">
                      <ExternalLink className="h-4 w-4" />{provider === "Wave" ? "Payer avec Wave" : "Ouvrir " + provider}
                    </button>
                    {provider !== "QMoney" && (
                      <button type="button" onClick={() => setDemoNotice("Code USSD *144# copié (aperçu)")} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs font-medium transition hover:bg-muted">
                        <Copy className="h-4 w-4" />Voir le code USSD
                      </button>
                    )}
                    <button type="button" onClick={() => setDemoNotice("Vérification automatique active — aucune requête envoyée")} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">
                      <RefreshCw className="h-3.5 w-3.5" />Vérifier le statut
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-muted/30 p-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-card text-primary-ink"><QrCode className="h-4 w-4" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold">Paiement par QR</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">Scannez depuis l’application Mobile Money.</p>
                    </div>
                    <MiniQr />
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-border/80 bg-muted/30 px-3 py-2.5 text-[11px] text-muted-foreground sm:max-w-[185px]">
                    <Headphones className="h-4 w-4 shrink-0 text-primary-ink" />
                    <span>Besoin d’aide ? <button type="button" onClick={() => setDemoNotice("Centre d’aide ouvert (aperçu)")} className="font-semibold text-foreground underline decoration-border underline-offset-2">Consulter l’aide</button></span>
                  </div>
                </div>
              </div>
            )}

            {status !== "pending" && (
              <div className="flex flex-col gap-2 p-5 sm:flex-row sm:p-7">
                <button type="button" onClick={() => setStatus("pending")} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:brightness-[0.97]">
                  {status === "success" ? "Retour au tableau de bord" : "Réessayer le dépôt"}<ArrowUpRight className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setDemoNotice("Historique des transactions (aperçu)")} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border px-4 text-xs font-medium transition hover:bg-muted">Voir mes transactions</button>
              </div>
            )}
          </section>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-border bg-card p-5 shadow-[0_8px_22px_hsl(0_0%_0%/0.035)] sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Récapitulatif</p><p className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.045em] tabular-nums">25 000 <span className="text-base font-medium tracking-normal text-muted-foreground">XAF</span></p></div>
                <span className="rounded-lg bg-primary-soft px-2.5 py-1 text-[10px] font-semibold text-primary-ink">Dépôt</span>
              </div>
              <div className="my-5 border-t border-dashed border-border" />
              <dl className="space-y-3.5 text-xs">
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Opérateur</dt><dd className="font-medium">{provider}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Téléphone</dt><dd className="font-medium tabular-nums">•• •• 48 21</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Frais</dt><dd className="font-medium tabular-nums">250 XAF</dd></div>
                <div className="flex justify-between gap-3 border-t border-border pt-3"><dt className="text-muted-foreground">Référence</dt><dd className="font-mono text-[11px] font-medium">YK-240518-7F2A</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Demande créée</dt><dd className="font-medium">18 mai, 14:26</dd></div>
              </dl>
              <button type="button" onClick={() => setDemoNotice("Référence copiée (aperçu)")} className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-primary-ink hover:underline"><Copy className="h-3.5 w-3.5" />Copier la référence</button>
            </section>

            <section className="rounded-xl border border-border/80 bg-muted/35 p-4">
              <div className="flex gap-3">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-card text-primary-ink"><ShieldCheck className="h-4 w-4" /></div>
                <div><p className="text-xs font-semibold">Paiement protégé</p><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Ne partagez jamais votre code secret. YookPay ne vous le demandera pas.</p></div>
              </div>
            </section>

            <button type="button" onClick={() => setDemoNotice("Historique des transactions (aperçu)")} className="group flex w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-left transition hover:bg-muted/40">
              <span><span className="block text-xs font-semibold">Mes transactions</span><span className="mt-0.5 block text-[11px] text-muted-foreground">Suivre tous mes paiements</span></span>
              <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </button>
          </aside>
        </div>
        <footer className="mt-5 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground"><LockKeyhole className="h-3 w-3" />Vos informations sont sécurisées</footer>
      </div>

      {notice && <div role="status" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-foreground px-4 py-3 text-xs font-medium text-background shadow-lg"><Check className="h-4 w-4 text-primary" />{notice}</div>}
    </main>
  );
}
