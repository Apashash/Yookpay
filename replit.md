# YookPay - African Payment Platform

## Overview

YookPay is a premium fintech platform for African markets — a multi-currency mobile money aggregator supporting Cameroon (XAF), Senegal (XOF), DRC (CDF), and USDT (crypto). Built with a Stripe/PayPal-style design philosophy.

## Stack

- **Node.js version**: 24 (dev) / 20 (Hostinger production)
- **Package manager**: pnpm (dev and Hostinger production)
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: Supabase (PostgreSQL) + Drizzle ORM
- **Validation**: Zod, drizzle-zod
- **Build backend**: esbuild → `dist/index.cjs` (CJS, self-contained)
- **Build frontend**: Vite → `dist/public/`
- **Frontend**: React + Vite + Tailwind CSS + Shadcn/UI
- **Auth**: JWT (bcryptjs + jsonwebtoken)
- **Rate limiting**: express-rate-limit
- **HTTP logging**: pino + pino-http

## Project Structure

```
client/src/       ← Frontend React (source)
  App.tsx         ← Root router
  pages/          ← All pages
  components/     ← UI components
  lib/auth.tsx    ← AuthProvider + JWT
  lib/api/        ← Generated API client (React Query hooks)

server/           ← Backend Express (source)
  index.ts        ← Entry point (reads PORT, runs migrations)
  app.ts          ← Express app (routes + static frontend serving)
  routes/         ← API routes (auth, wallets, transactions, admin...)
  lib/            ← logger, migrations, pixpay, izichangepay, fxRates
  middlewares/    ← authMiddleware, adminMiddleware, rateLimitMiddleware
  services/       ← feeService, providerService

shared/           ← Shared between frontend and backend
  db.ts           ← Database connection (Drizzle + pg pool)
  schema/         ← Drizzle schema (users, wallets, transactions...)
  api-zod/        ← Generated Zod validation schemas

dist/             ← Production build output (committed to git)
  index.cjs       ← Backend bundle (Hostinger Node.js entry point)
  public/         ← Frontend static files (served by Express)

build.mjs         ← esbuild config → dist/index.cjs
vite.config.ts    ← Vite config → dist/public/
```

## YookPay domains

- `yookpay.com` (and `www.yookpay.com`) — public landing page.
- `pay.yookpay.com` — public hosted payment-link pages at `/pay/:token`.
- `backoffice-ashtech.yookpay.com` — user portal.
- `ashtech-backadmin.yookpay.com` — admin portal.
- `api.yookpay.com` — API and provider callbacks only; it does not serve the portal.
- `docs.yookpay.com` — public merchant API documentation.

The production frontend sends API requests to `https://api.yookpay.com`; local Replit development keeps using the Vite `/api` proxy. The Replit `APP_URL` points to the landing page for customer redirects, while Maviance, PixPay, and AccountPe callbacks point to the API host.

## Key Features

### Backend
- **Rate limiting**: Global (200/15min), Auth (10/15min), Transactions (5/min per user)
- **Dynamic fee system**: Per-country, per-operator, per-type fee table
- **PixPay Innov API**: Real payment processing
- **IziChangePay API**: USDT direct-charge deposits (TRC-20) and confirmed payouts
- **Exchange**: direct conversions between XAF/XOF/CDF country wallets; separate Fiat→USDT and USDT→Fiat paths remain available
- **Direct conversion fees**: XAF/XOF within the same currency family are 1:1; provider fees and Ashtech margin are configured separately by route
- **FX Rates**: open.er-api.com (1h cache) with fallback rates
- **Webhook support**: POST /api/transactions/webhook + POST /api/izipay/webhook
- **Admin panel**: User management, KYC queue, PixPay config, Conversion rates, Exchanges
- **Static file serving**: Express serves `dist/public/` in production

### Frontend
- **UI style**: Dark fintech theme (navy + electric indigo), Inter font
- **Dashboard**: Wallet balances (XAF/XOF/CDF/USDT 4-column grid), 7-day volume chart
- **Deposit/Withdrawal**: Mobile Money + Crypto USDT tabs
- **Transfer**: Virement Interne + direct country-to-country conversion, with the separate 2-step USDT exchange still available
- **JWT auth**: Token in localStorage, `setAuthTokenGetter` wires all API calls
- **French language interface**
- French interface copy should be direct and natural. Avoid AI-style filler, dramatic em dashes, decorative emojis in headings, excessive bold, and canned conclusions. Keep technical values and placeholders unchanged.

## Database (Hostinger MySQL migration in progress)

- The user selected Hostinger MySQL as YookPay's eventual production database and requested migration of all existing tables and data from Replit PostgreSQL.
- Until the schema, queries, and data are fully migrated and verified, Replit PostgreSQL remains the active source. Do not change the production connection or stop the current database before the user approves cutover.
- Use a dedicated MySQL database for `yookpay.com`; do not reuse a database assigned to another site or the legacy `yookpay_mysql.sql` schema without reconciling it against the current PostgreSQL schema.
- Do not use the existing `MYSQL_DATABASE_URL` secret for YookPay. Keep any dedicated Hostinger connection in a separate secret and never print or commit its value.
- Do not start or use the obsolete local MariaDB workflow as the production target.

## Environment Variables (Secrets)
- `DATABASE_URL` — Managed by Replit for PostgreSQL; do not set manually.
- `SESSION_SECRET` — Clé JWT (déjà configurée)
- `TELEGRAM_BOT_TOKEN` — jeton serveur du bot admin créé avec @BotFather; configurez-le séparément dans l’application API Hostinger pour la production
- `ADMIN_ACTION_PIN` — code administrateur partagé de 4 chiffres, requis à chaque entrée dans le panneau admin et pour chaque écriture `/api/admin`; 3 erreurs déclenchent un blocage global de 30 minutes, conservé en base
- `PIXPAY_API_KEY_CDF` — PixPay API key for CDF
- `PIXPAY_API_KEY_XAF` — PixPay API key for XAF
- `PIXPAY_API_KEY_XOF` — PixPay API key for XOF
- `IZIPAY_API_KEY` — IziChangePay API key (`sk_test_` or `sk_live_`)
- `IZIPAY_API_KEY_SANDBOX` — optional sandbox key for non-production environments
- `IZIPAY_ALLOW_LIVE_IN_DEVELOPMENT` — set to `true` only when explicitly authorizing real IziChange operations from the development preview
- `IZIPAY_WEBHOOK_SECRET` — HMAC secret for IziChangePay webhooks
- `IZIPAY_API_BASE_URL` — optional IziChangePay API URL override
- `APP_URL` — Public application URL used for customer returns
- `PAYDUNYA_MASTER_KEY`, `PAYDUNYA_PUBLIC_KEY`, `PAYDUNYA_PRIVATE_KEY`, `PAYDUNYA_TOKEN` — PayDunya API credentials; the current PayIn/Payout config check uses master, private, and token; keep all values in the server environment, never in Git or chat
- `PAYDUNYA_MODE` — `sandbox` or `live`; PayDunya SoftPay deposits and payouts require `live`
- `PAYDUNYA_CALLBACK_BASE_URL`, `PAYDUNYA_RETURN_BASE_URL`, `YOOKLINK_BASE_URL` — optional callback, customer-return, and payment-link origins; see `HOSTINGER_DEPLOY.md`
- `MESOMB_APPLICATION_KEY`, `MESOMB_ACCESS_KEY`, `MESOMB_SECRET_KEY` — MeSomb application credentials; keep them only in the server's secure environment
- `MESOMB_WEBHOOK_SECRET` — MeSomb webhook signing secret; configure the callback `https://api.yookpay.com/api/ipn/mesomb`; pending transactions are also reconciled by status checks
- `AFRIBAPAY_API_USERNAME`, `AFRIBAPAY_API_KEY`, `AFRIBAPAY_MERCHANT_KEY` — Afribapay credentials; keep them only in the server's secure environment
- `AFRIBAPAY_API_BASE_URL`, `AFRIBAPAY_PAYOUT_BASE_URL` — optional HTTPS overrides; production defaults are `https://api.afribapay.com` and `https://api-payout.afribapay.com`
- `AFRIBAPAY_CALLBACK_URL` — public HTTPS callback `https://api.yookpay.com/api/ipn/afribapay`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` — Cloudflare R2 credentials and private bucket for new KYC/KYB uploads; keep the access key and secret only in the server environment
- The user confirmed the two production API roots above. Afribapay's public collection documents Sandbox URLs and warns that Sandbox can process real transactions. Do not test payments against Sandbox; routes remain unavailable until credentials and callback configuration are present.

## Demo / Admin Credentials
- Demo: demo@yookpay.com / Demo1234!
- Admin: Mfouapon0237@gmail.com

## Key Commands

### Running in Replit

Use the **Run** button (`Project`) to start these services together:

- `Start application`: React/Vite on port 5000, with same-origin `/api` requests proxied to port 8080.
- `Local development database`: MariaDB using a private Unix socket in `.local/mysql`; initializes `yookpay_dev` from `yookpay_mysql.sql` on first run.
- `artifacts/api-server: API Server`: waits for the local database, builds the existing API, then starts it on port 8080.

Install dependencies with `pnpm install --frozen-lockfile`. Development environment settings select the existing MySQL driver and the local socket database, not the production database. `SESSION_SECRET` is supplied through Replit Secrets. Local data is excluded from Git and deployment.

The local database starts without customer accounts; register a new account to test. Payment-provider credentials are not included in the import, so real payment processing requires separately configured provider secrets. No production data was copied.

The separate `artifacts/yookpay: web` workflow is not needed while `Start application` is running; do not start both frontend workflows.

```bash
npm run build:frontend   # Vite → dist/public/
npm run build:backend    # esbuild → dist/index.cjs
npm run build            # Both
npm start                # node dist/index.cjs (production)
pnpm --filter @workspace/db run push   # Push DB schema to Supabase
```

## Hostinger Deployment

- **Source**: GitHub `Apashash/Yookpay`, branch `main`
- **Build**: Node.js 20, pnpm, `build`
- **Entry file**: `dist/index.cjs`
- See `HOSTINGER_DEPLOY.md` for the Hostinger build and environment settings

## Important Code Patterns
- `customFetch` returns parsed JSON directly — never chain `.then(r => r.json())`
- `@workspace/*` imports resolved via esbuild aliases (backend) and Vite aliases (frontend)
- bcryptjs (pure JS) used instead of bcrypt (native) for esbuild compatibility
- USDT wallet uses country code `"ZZ"` as placeholder
- `crypto_exchanges` table tracks USDT exchange with STEP1_DONE/PENDING_ADMIN/COMPLETED/REJECTED states
- Express wildcard uses regex `/^(?!\/api).*/` (Express 5 compatible)
