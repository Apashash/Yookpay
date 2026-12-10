---
name: Afribapay integration documentation
description: Verified requirements and gaps in Afribapay's published Postman documentation.
---

Follow Afribapay's published API documentation exactly:

- Obtain a bearer token with the API username and API key using the documented token endpoint. Reuse it until its expiry; credentials are environment-specific.
- PAYIN and PAYOUT requests include the documented operator, phone number, amount, currency, country, and merchant key. Generate a unique `order_id` for every transaction; never reuse it.
- Only `SUCCESS` and `FAILED` are final. `PENDING`, HTTP errors, and timeouts do not establish transaction failure. Afribapay documents `401` as missing, invalid, or expired credentials and `403` as access denied or insufficient permissions; for either, verify credentials, merchant permissions, and API access configuration.
- A status lookup `404` means the resource was not found; it does not prove transaction failure. Stop automatic lookups after a payout returns 404, keep it pending, and wait for a verified webhook or manual provider reconciliation. Afribapay warns that repeated lookups for nonexistent IDs may suspend the merchant's Transaction Status API access.
- The published payment-method matrix is indicative and lists 34 routes with both Payin and Payout marked available. `/v1/countries` is described as the current catalog and returns countries, currencies, operators, and OTP requirements, but the published response example does not contain separate Payin/Payout flags. Do not infer payout support for operators outside the documented payout matrix.
- Wallet OTP requires the separate `/v1/pay/otp` request before submitting the final PAYIN. Wave and Djamo examples return `provider_link`; Djamo prose also calls it `payment_link`, so accept only the documented response keys.
- Verify webhooks against the exact raw request body with HMAC-SHA256 using the API key and the `Afribapay-Sign` / `AFRIBAPAY_SIGN` header. Reject missing or invalid signatures, validate the local order, amount, currency, operator, and final status, and process duplicates idempotently.
- Afribapay warns that Sandbox can process real financial transactions. Never initiate Sandbox payment or payout tests without explicit authorization.
- The published collection contains only Sandbox URLs. The user confirmed Production API roots `https://api.afribapay.com` and `https://api-payout.afribapay.com`; use these only as production defaults, with explicit overrides supported, and never default development to production.
- The docs provide conflicting generic amount limits and say the actual limits vary by currency and operator, with the complete list in the merchant dashboard. Do not impose a universal provider limit without the account-specific values.

**Why:** The user explicitly requires exact documentation-based flows and no assumptions. The first review missed requirements in nested collection-folder descriptions; the user later confirmed the official production roots because the public collection does not list them.

**How to apply:** Before changing this provider, inspect the full Postman collection, including folder-level descriptions, examples, status guidance, and response shapes. Keep development separate from production. Treat undocumented payout coverage and merchant-specific limits as unresolved; never infer a failed payout or resend it from an HTTP error alone. Use the provider response body or its request ID to investigate the specific cause.
