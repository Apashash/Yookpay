import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import path from "path";
import router from "./routes";
import { logger } from "./lib/logger";
import { globalRateLimit } from "./middlewares/rateLimitMiddleware";

// __dirname is natively available in CJS (esbuild output format)
declare var __dirname: string;

const app: Express = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (req.secure || req.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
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
  "https://backoffice-ashtech.yookpay.com",
  "https://ashtech-backadmin.yookpay.com",
]);
app.use(cors({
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
        ) return callback(null, true);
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
  ],
  maxAge: 600,
  optionsSuccessStatus: 204,
}));
app.use(express.json({
  limit: "75mb",
  verify: (req, _res, body) => {
    const request = req as express.Request & { rawBody?: Buffer };
    if (
      request.originalUrl?.startsWith("/api/izipay/webhook") ||
      request.originalUrl?.startsWith("/api/ipn/accountpe")
    ) {
      request.rawBody = body;
    }
  },
}));
app.use(express.urlencoded({ extended: true, limit: "75mb" }));

app.get("/healthz", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api", router);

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
app.use(express.static(frontendDist, {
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
}));
app.get(/^(?!\/api).*/, (_req, res) => {
  res.setHeader("Cache-Control", "no-cache, must-revalidate");
  res.sendFile(path.join(frontendDist, "index.html"));
});

export default app;
