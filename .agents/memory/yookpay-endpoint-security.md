---
name: YookPay endpoint security
description: Standing protection rules for YookPay API routes and public forms.
---

Protect each endpoint according to its role rather than applying a blanket login requirement. Private account and wallet routes require an active JWT session; administration also requires the admin role. Merchant server-to-server routes use merchant API keys. Provider callbacks must verify signatures or re-read the provider's authoritative transaction status before settlement. Public login, registration, and checkout forms use server-verified Turnstile and rate limits; public health and catalog routes remain narrowly scoped and rate-limited.

**Why:** The user asked that every endpoint be protected, with BotGuard and rate limits, without breaking legitimate payments.

**How to apply:** Classify each new route before exposing it. Keep payment callbacks and public checkout reachable only with their role-specific verification, and test that unauthenticated account/admin access and forged settlement requests fail closed.
