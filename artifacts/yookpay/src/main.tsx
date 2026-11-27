import { createRoot } from "react-dom/client";
import { setBaseUrl } from "@workspace/api-client-react";
import { YOOKPAY_API_ORIGIN } from "./lib/domains";
import App from "./App";
import "./index.css";

setBaseUrl(import.meta.env.DEV ? null : YOOKPAY_API_ORIGIN);

createRoot(document.getElementById("root")!).render(<App />);
