import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { customFetch } from "@workspace/api-client-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { YookPayLogo } from "@/components/yookpay-logo";

function errorMessage(error: unknown, fallback: string): string {
  const value = error as { data?: { message?: string }; message?: string };
  return value?.data?.message ?? value?.message ?? fallback;
}

function AuthPageFrame({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-md rounded-[14px] border border-border bg-card p-6 shadow sm:p-8">
        <div className="mb-6 flex justify-center"><YookPayLogo size="lg" /></div>
        {children}
      </section>
    </main>
  );
}

export function EmailVerificationPage() {
  const [, setLocation] = useLocation();
  const token = new URLSearchParams(window.location.search).get("token");
  const initialEmail = new URLSearchParams(window.location.search).get("email") ?? "";
  const [email, setEmail] = useState(initialEmail);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "success" | "error">(
    token ? "loading" : "ready",
  );
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void customFetch<{ message: string }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    }).then((response) => {
      if (cancelled) return;
      setMessage(response.message);
      setStatus("success");
    }).catch((error: unknown) => {
      if (cancelled) return;
      setMessage(errorMessage(error, "Le lien est invalide ou expiré."));
      setStatus("error");
    });
    return () => { cancelled = true; };
  }, [token]);

  const resend = async (event: FormEvent) => {
    event.preventDefault();
    if (!turnstileToken) return;
    try {
      const response = await customFetch<{ message: string }>("/api/auth/email-verification/resend", {
        method: "POST",
        body: JSON.stringify({ email, turnstileToken }),
      });
      setMessage(response.message);
      setStatus("success");
    } catch (error) {
      setMessage(errorMessage(error, "L’envoi du lien a échoué."));
      setStatus("error");
    } finally {
      setTurnstileToken("");
      setResetKey((value) => value + 1);
    }
  };

  return (
    <AuthPageFrame>
      <h1 className="text-center text-2xl font-bold">Vérification de l’adresse email</h1>
      {status === "loading" ? (
        <p className="mt-4 text-center text-muted-foreground">Vérification en cours…</p>
      ) : (
        <p className={`mt-4 text-center ${status === "error" ? "text-destructive" : "text-muted-foreground"}`}>
          {message || "Confirmez l’adresse email utilisée pour votre compte."}
        </p>
      )}
      {status !== "loading" && status !== "success" && (
        <form className="mt-6 space-y-4" onSubmit={resend}>
          <Input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Adresse email"
          />
          <TurnstileWidget action="email" onToken={setTurnstileToken} resetKey={resetKey} />
          <Button className="w-full" type="submit" disabled={!turnstileToken}>Renvoyer le lien</Button>
        </form>
      )}
      <div className="mt-6 text-center">
        <Link href="/login" className="text-primary hover:underline">Retour à la connexion</Link>
        {status === "success" && (
          <Button className="ml-3" variant="outline" onClick={() => setLocation("/login")}>Se connecter</Button>
        )}
      </div>
    </AuthPageFrame>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!turnstileToken) return;
    setPending(true);
    setError("");
    try {
      const response = await customFetch<{ message: string }>("/api/auth/password-reset/request", {
        method: "POST",
        body: JSON.stringify({ email, turnstileToken }),
      });
      setMessage(response.message);
    } catch (caught) {
      setError(errorMessage(caught, "La demande n’a pas pu être envoyée."));
    } finally {
      setPending(false);
      setTurnstileToken("");
      setResetKey((value) => value + 1);
    }
  };

  return (
    <AuthPageFrame>
      <h1 className="text-center text-2xl font-bold">Réinitialiser le mot de passe</h1>
      <p className="mt-3 text-center text-sm text-muted-foreground">Nous enverrons un lien temporaire si cette adresse correspond à un compte.</p>
      {message ? (
        <p role="status" className="mt-5 rounded-md bg-muted p-4 text-sm">{message}</p>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <Input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Adresse email"
          />
          <TurnstileWidget action="password-reset" onToken={setTurnstileToken} resetKey={resetKey} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button className="w-full" type="submit" disabled={pending || !turnstileToken}>
            {pending ? "Envoi…" : "Envoyer le lien"}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center"><Link href="/login" className="text-primary hover:underline">Retour à la connexion</Link></p>
    </AuthPageFrame>
  );
}

export function ResetPasswordPage() {
  const [, setLocation] = useLocation();
  const { logout } = useAuth();
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("Le lien de réinitialisation est incomplet.");
      return;
    }
    if (password.length < 12) {
      setError("Le mot de passe doit contenir au moins 12 caractères.");
      return;
    }
    if (password !== confirmation) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    if (!turnstileToken) return;

    setPending(true);
    try {
      await customFetch("/api/auth/password-reset/confirm", {
        method: "POST",
        body: JSON.stringify({ token, password, turnstileToken }),
      });
      logout();
      setLocation("/login");
    } catch (caught) {
      setError(errorMessage(caught, "Le lien est invalide ou expiré."));
    } finally {
      setPending(false);
      setTurnstileToken("");
      setResetKey((value) => value + 1);
    }
  };

  return (
    <AuthPageFrame>
      <h1 className="text-center text-2xl font-bold">Choisir un nouveau mot de passe</h1>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <Input
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Nouveau mot de passe (12 caractères minimum)"
        />
        <Input
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          placeholder="Confirmer le mot de passe"
        />
        <TurnstileWidget action="password-reset" onToken={setTurnstileToken} resetKey={resetKey} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="w-full" type="submit" disabled={pending || !turnstileToken}>
          {pending ? "Enregistrement…" : "Enregistrer le mot de passe"}
        </Button>
      </form>
      <p className="mt-6 text-center"><Link href="/login" className="text-primary hover:underline">Retour à la connexion</Link></p>
    </AuthPageFrame>
  );
}
