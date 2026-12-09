---
name: YookPay API domain
description: User's API hostname, portal domain separation, and merchant-facing routing rules.
---

The user chose `api.yookpay.com` as the dedicated API-only hostname. The landing page stays on `yookpay.com`, the user backoffice on `backoffice-ashtech.yookpay.com`, and the admin panel on `ashtech-backadmin.yookpay.com`. On Hostinger, the four YookPay hosts share one document root, but Node.js environment variables are scoped to each app: values set on `yookpay.com` are not automatically visible to `api.yookpay.com`.

**Why:** The user explicitly defined these domain roles and clarified that the API hostname must handle API requests only, not display a portal. Hostinger's runtime logs also confirmed that the API process does not inherit environment variables configured on the root-domain app, even though both use the same files.

**How to apply:** Route portal API requests to `https://api.yookpay.com`; keep each portal on its existing hostname and preserve its CDN settings. Put API secrets and settings in the `api.yookpay.com` Node.js app. Since the YookPay hosts share files, normally build the root app once and restart the API process. If the root Git clone fails but an API Git build succeeds, it can publish the same shared files; restart the root Node.js process afterward. Do not run separate builds for the two `other`-type portal hosts.

Public merchant documentation and customer-facing screens must not identify payment-processing providers, expose provider fields, or explain internal routing. Merchants need only the API fields and steps they use directly.

**Why:** The user explicitly clarified that provider assignment is internal and must not appear in public documentation, then said not to explain routing because it can imply direct operator connectivity.

**How to apply:** Keep provider identities, provider fields, and internal routing explanations out of merchant docs and customer-facing copy. Document merchant request fields, responses, and customer-facing steps only. Preserve operator names when they are API input values.

The same restriction applies to the user portal, hosted payment pages, legal pages, transaction status, and error messages. Use generic payment-service wording and sanitize provider-originated messages. Keep provider names available in admin-only screens; preserve customer-visible mobile-money operator names.

**Why:** The user explicitly said internal provider identities must never appear on the user side, not only in public documentation.

**How to apply:** Audit static text and API-derived messages across user-facing routes. Replace provider-specific explanations with generic copy, and sanitize server messages before displaying them. Do not remove operator names customers need to select.

When the internal assignment selects Afribapay, calculate the country tax on the complete merchant fee (provider fee plus margin). Include it in the total rate and fee amount; do not expose a separate tax line.

**Why:** The user clarified that taxes apply when Afribapay is internally assigned and selected the complete merchant fee as the tax base.

**How to apply:** Apply the country percentage to the complete pre-tax merchant fee only on the internally assigned route. Describe `feeRate` and `feeAmount` as totals, without exposing provider identity, tax source, or a separate tax field in public documentation.
