import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import path from "path";
import router from "./routes";
import { logger } from "./lib/logger";
import { createCsrfCookie } from "./lib/authCookies";
import { csrfMiddleware } from "./middlewares/csrfMiddleware";
import { globalRateLimit } from "./middlewares/rateLimitMiddleware";

// __dirname is natively available in CJS (esbuild output format)
declare var __dirname: string;

const app: Express = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
const HTTPS_HOSTNAMES = new Set([
  "yookpay.com",
  "www.yookpay.com",
  "pay.yookpay.com",
  "api.yookpay.com",
  "docs.yookpay.com",
  "backoffice-ashtech.yookpay.com",
  "ashtech-backadmin.yookpay.com",
]);
app.use((req, res, next) => {
  const hostname = req.hostname.toLowerCase().replace(/\.$/, "");
  const forwardedProtocol = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (
    process.env.NODE_ENV === "production" &&
    HTTPS_HOSTNAMES.has(hostname) &&
    !req.secure &&
    forwardedProtocol !== "https" &&
    req.path !== "/healthz" &&
    req.path !== "/api/healthz"
  ) {
    const secureOrigin = `https://${hostname}`;
    const secureTarget = new URL(req.originalUrl, secureOrigin);
    if (secureTarget.origin !== secureOrigin) {
      res.status(400).end();
      return;
    }
    res.redirect(308, secureTarget.href);
    return;
  }

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "script-src 'self' https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://api.yookpay.com https://challenges.cloudflare.com wss://api.yookpay.com",
      "frame-src 'self' https://challenges.cloudflare.com",
      "upgrade-insecure-requests",
    ].join("; "),
  );
  if (req.secure || forwardedProtocol === "https") {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  next();
});
app.use(globalRateLimit);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
const allowedOrigins = new Set([
  "https://yookpay.com",
  "https://www.yookpay.com",
  "https://pay.yookpay.com",
  "https://backoffice-ashtech.yookpay.com",
  "https://ashtech-backadmin.yookpay.com",
]);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);
      if (process.env.NODE_ENV !== "production") {
        try {
          const hostname = new URL(origin).hostname.toLowerCase();
          if (
            hostname === "localhost" ||
            hostname === "127.0.0.1" ||
            hostname.endsWith(".replit.dev") ||
            hostname.endsWith(".replit.app")
          )
            return callback(null, true);
        } catch {
          return callback(null, false);
        }
      }
      return callback(null, false);
    },
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "X-API-Key",
      "X-Payment-Link-Token",
      "X-Requested-With",
      "X-CSRF-Token",
      "X-Admin-Action-Token",
      "X-Admin-Panel-Token",
    ],
    maxAge: 600,
    optionsSuccessStatus: 204,
    credentials: true,
  }),
);
const preserveSignedWebhookBody = (
  req: express.Request,
  _res: express.Response,
  body: Buffer,
): void => {
  const request = req as express.Request & { rawBody?: Buffer };
  if (
    request.originalUrl?.startsWith("/api/izipay/webhook") ||
    request.originalUrl?.startsWith("/api/ipn/accountpe") ||
    request.originalUrl?.startsWith("/api/ipn/mesomb") ||
    request.originalUrl?.startsWith("/api/ipn/afribapay")
  ) {
    request.rawBody = body;
  }
};

app.use(
  "/api/kyc/identity/document",
  express.json({ limit: "15mb", verify: preserveSignedWebhookBody }),
);
app.use(
  "/api/kyc/identity",
  express.json({ limit: "50mb", verify: preserveSignedWebhookBody }),
);
app.use(
  "/api/kyc/kyb/document",
  express.json({ limit: "70mb", verify: preserveSignedWebhookBody }),
);
app.use(express.json({ limit: "1mb", verify: preserveSignedWebhookBody }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());
app.use(csrfMiddleware);

app.get("/healthz", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/api/auth/csrf", (req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    res.json({ csrfToken: createCsrfCookie(req, res) });
  } catch {
    res
      .status(503)
      .json({
        error: "AuthUnavailable",
        message: "La protection de session n’est pas configurée.",
      });
  }
});

app.use("/api", router);

app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!(req.path === "/api" || req.path.startsWith("/api/"))) {
    next(err);
    return;
  }
  if (res.headersSent) {
    next(err);
    return;
  }

  const error = err && typeof err === "object"
    ? err as { type?: unknown; name?: unknown }
    : {};
  if (error.type === "entity.too.large") {
    res.status(413).json({ error: "PayloadTooLarge", message: "La requête dépasse la taille autorisée." });
    return;
  }
  if (error.type === "entity.parse.failed") {
    res.status(400).json({ error: "InvalidRequestBody", message: "Le corps JSON est invalide." });
    return;
  }

  logger.error(
    { errorName: typeof error.name === "string" ? error.name : "UnknownError" },
    "Unhandled API request error",
  );
  res.status(500).json({ error: "InternalError", message: "Une erreur interne est survenue." });
});

// The API hostname is reserved for API traffic; never serve the portal SPA there.
app.use((req, res, next) => {
  const hostname = req.hostname.toLowerCase().replace(/\.$/, "");
  if (hostname !== "api.yookpay.com") return next();

  if (req.path === "/" && (req.method === "GET" || req.method === "HEAD")) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      service: "YookPay API",
      status: "ok",
      healthcheck: "/healthz",
    });
  }

  return res.status(404).json({
    error: "Not Found",
    message: "This hostname serves API routes only.",
  });
});

function resolveFrontendDist(): string {
  if (process.env.FRONTEND_DIST_PATH) {
    return path.resolve(process.env.FRONTEND_DIST_PATH);
  }
  // Try multiple candidate paths to work from both bundle locations:
  // - artifacts/api-server/dist/index.cjs  → ../../yookpay/dist/public
  // - dist/index.cjs (root)                → public
  const candidates = [
    path.resolve(__dirname, "../../yookpay/dist/public"),
    path.resolve(__dirname, "public"),
  ];
  const fs = require("fs") as typeof import("fs");
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}
const frontendDist = resolveFrontendDist();

logger.info({ frontendDist }, "Serving frontend from");

const fingerprintedAssets = `${path.join(frontendDist, "assets")}${path.sep}`;
app.use(
  express.static(frontendDist, {
    setHeaders(res, filePath) {
      const isFingerprint =
        filePath.startsWith(fingerprintedAssets) &&
        /-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/i.test(path.basename(filePath));

      if (isFingerprint) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      } else if (path.basename(filePath) === "index.html") {
        res.setHeader("Cache-Control", "no-cache, must-revalidate");
      }
    },
  }),
);
app.get(/^(?!\/api).*/, (_req, res) => {
  res.setHeader("Cache-Control", "no-cache, must-revalidate");
  res.sendFile(path.join(frontendDist, "index.html"));
});

export default app;
