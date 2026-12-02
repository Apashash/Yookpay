---
name: PayDunya production key configuration
description: YookPay's rule for configuring all PayDunya production credentials.
---

Always include `PAYDUNYA_PUBLIC_KEY` alongside `PAYDUNYA_MASTER_KEY`, `PAYDUNYA_PRIVATE_KEY`, and `PAYDUNYA_TOKEN` when documenting or setting up PayDunya production credentials. The current PayIn/Payout readiness check requires master key, private key, token, and `PAYDUNYA_MODE=live`; it does not require the public key.

**Why:** The user explicitly asked that the public key always be included too, while the current server-side PayIn/Payout implementation does not consume it.

**How to apply:** Include the public key in Hostinger and environment setup instructions, but do not make it a payment-readiness requirement unless the integration starts using it.
