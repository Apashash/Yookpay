import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_ID = "cloudflare-turnstile-script";

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);

  return new Promise((resolve, reject) => {
    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    const onLoad = () => window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not initialize"));
    const onError = () => reject(new Error("Turnstile script could not load"));

    if (!script) {
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.addEventListener("load", onLoad, { once: true });
      script.addEventListener("error", onError, { once: true });
      document.head.appendChild(script);
      return;
    }

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });
  });
}

export function TurnstileWidget({
  action,
  onToken,
  resetKey = 0,
}: {
  action: "login" | "register" | "payment" | "email" | "password-reset";
  onToken: (token: string) => void;
  resetKey?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;
  const siteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "").trim();

  useEffect(() => {
    if (!siteKey || !containerRef.current) {
      onTokenRef.current("");
      return;
    }

    let cancelled = false;
    void loadTurnstile()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        setLoadFailed(false);
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: siteKey,
          action,
          callback: (token) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(""),
          "error-callback": () => onTokenRef.current(""),
        });
      })
      .catch(() => {
        setLoadFailed(true);
        onTokenRef.current("");
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = null;
      onTokenRef.current("");
    };
  }, [siteKey, action]);

  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetKey]);

  return (
    <div className="space-y-2">
      {siteKey && !loadFailed ? (
        <div ref={containerRef} aria-label="Vérification anti-robot" />
      ) : (
        <p role="alert" className="text-sm text-destructive">
          {!siteKey
            ? "La protection anti-robot n’est pas configurée. Le formulaire est temporairement indisponible."
            : "Impossible de charger la vérification anti-robot. Vérifiez votre connexion puis réessayez."}
        </p>
      )}
    </div>
  );
}
