# YookPay - African Payment Platform

## Overview

YookPay is a premium fintech platform for African markets — a multi-currency mobile money aggregator supporting Cameroon (XAF), Senegal (XOF), DRC (CDF), and USDT (crypto). Built with a Stripe/PayPal-style design philosophy.

## Stack

- **Node.js version**: 24
- **Package manager**: pnpm (dev) / npm (Plesk production)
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
  index.cjs       ← Backend bundle (Plesk startup file)
  public/         ← Frontend static files (served by Express)

build.mjs         ← esbuild config → dist/index.cjs
vite.config.ts    ← Vite config → dist/public/
```

## Key Features

### Backend
- **Rate limiting**: Global (200/15min), Auth (10/15min), Transactions (5/min per user)
- **Dynamic fee system**: Per-country, per-operator, per-type fee table
- **PixPay Innov API**: Real payment processing
- **IziChangePay API**: USDT direct-charge deposits (TRC-20) and confirmed payouts
- **USDT Exchange**: Fiat→USDT (instant, 2% fee) and USDT→Fiat (admin approval)
- **FX Rates**: open.er-api.com (1h cache) with fallback rates
- **Webhook support**: POST /api/transactions/webhook + POST /api/izipay/webhook
- **Admin panel**: User management, KYC queue, PixPay config, Conversion rates, Exchanges
- **Static file serving**: Express serves `dist/public/` in production

### Frontend
- **UI style**: Dark fintech theme (navy + electric indigo), Inter font
- **Dashboard**: Wallet balances (XAF/XOF/CDF/USDT 4-column grid), 7-day volume chart
- **Deposit/Withdrawal**: Mobile Money + Crypto USDT tabs
- **Transfer**: Virement Interne + Échange USDT with 2-step stepper
- **JWT auth**: Token in localStorage, `setAuthTokenGetter` wires all API calls
- **French language interface**
- French interface copy should be direct and natural. Avoid AI-style filler, dramatic em dashes, decorative emojis in headings, excessive bold, and canned conclusions. Keep technical values and placeholders unchanged.

## Database (MariaDB — Plesk)

- Replit preview uses an isolated local MariaDB via `scripts/start-local-db.sh` and `scripts/start-local-api.sh`.
- Data lives in `.local/mysql` (ignored by Git/deployment); the server accepts Unix-socket connections only.
- Start `Local development database` before the API workflow. The schema is imported only on first initialization; restarting preserves local data.
- This is a fresh development database, not a copy of Plesk. Production continues to use `MYSQL_DATABASE_URL`; local socket selection is explicit in the preview workflow.

- **Serveur** : localhost:3306 (MariaDB 11.4.12, Plesk)
- **Base** : ashtechp_Ashtech237
- **ORM** : Drizzle ORM + mysql2
- **Tables** : users, wallets, transactions, api_keys, kyc_documents, kyc_profiles, user_fees, user_operator_fees, crypto_exchanges, conversion_fees, pixpay_services, platform_config, notifications, payment_links, support_links, usdt_rates, maviance_services, payment_provider_config
- **Schéma SQL** : `yookpay_mysql.sql` (à importer via phpMyAdmin)

## Environment Variables (Secrets)
- `MYSQL_DATABASE_URL` — Connexion MySQL : `mysql://USER:PASSWORD@HOST:3306/DB_NAME`
- `SESSION_SECRET` — Clé JWT (déjà configurée)
- `PIXPAY_API_KEY_CDF` — PixPay API key for CDF
- `PIXPAY_API_KEY_XAF` — PixPay API key for XAF
- `PIXPAY_API_KEY_XOF` — PixPay API key for XOF
- `IZIPAY_API_KEY` — IziChangePay API key (`sk_test_` or `sk_live_`)
- `IZIPAY_API_KEY_SANDBOX` — optional sandbox key for non-production environments
- `IZIPAY_ALLOW_LIVE_IN_DEVELOPMENT` — set to `true` only when explicitly authorizing real IziChange operations from the development preview
- `IZIPAY_WEBHOOK_SECRET` — HMAC secret for IziChangePay webhooks
- `IZIPAY_API_BASE_URL` — optional IziChangePay API URL override
- `APP_URL` — Public URL for IPN callbacks

## Demo / Admin Credentials
- Demo: demo@yookpay.com / Demo1234!
- Admin: Mfouapon0237@gmail.com

## Key Commands

```bash
npm run build:frontend   # Vite → dist/public/
npm run build:backend    # esbuild → dist/index.cjs
npm run build            # Both
npm start                # node dist/index.cjs (production)
pnpm --filter @workspace/db run push   # Push DB schema to Supabase
```

## Plesk Deployment

- **Startup file**: `dist/index.cjs`
- **No npm install needed** — dist/ is committed to git with all deps bundled
- See `PLESK_DEPLOY.md` for full guide

## Important Code Patterns
- `customFetch` returns parsed JSON directly — never chain `.then(r => r.json())`
- `@workspace/*` imports resolved via esbuild aliases (backend) and Vite aliases (frontend)
- bcryptjs (pure JS) used instead of bcrypt (native) for esbuild compatibility
- USDT wallet uses country code `"ZZ"` as placeholder
- `crypto_exchanges` table tracks USDT exchange with STEP1_DONE/PENDING_ADMIN/COMPLETED/REJECTED states
- Express wildcard uses regex `/^(?!\/api).*/` (Express 5 compatible)
