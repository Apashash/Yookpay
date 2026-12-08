import { createRoot } from "react-dom/client";
import { setBaseUrl } from "@workspace/api-client-react";
import { YOOKPAY_API_ORIGIN } from "./lib/domains";
import App from "./App";
import "./index.css";

setBaseUrl(import.meta.env.DEV ? null : YOOKPAY_API_ORIGIN);

const CHUNK_RELOAD_STORAGE_KEY = "yookpay:chunk-reload-at";
const CHUNK_RELOAD_WINDOW_MS = 60_000;

window.addEventListener("vite:preloadError", (event) => {
  let shouldReload = false;

  try {
    const lastReloadAt = Number(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) ?? "0");
    shouldReload = !lastReloadAt || Date.now() - lastReloadAt > CHUNK_RELOAD_WINDOW_MS;
    if (shouldReload) {
      sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(Date.now()));
    }
  } catch {
    // Keep the route error boundary available if storage is disabled.
  }

  if (shouldReload) {
    event.preventDefault();
    window.location.reload();
  }
});

createRoot(document.getElementById("root")!).render(<App />);
