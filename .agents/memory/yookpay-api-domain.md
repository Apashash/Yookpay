---
name: YookPay API domain
description: User's chosen API hostname and the requirement to keep existing portal CDN settings intact.
---

The user chose `api.yookpay.com` as the dedicated API-only hostname. The landing page stays on `yookpay.com`, the user backoffice on `backoffice-ashtech.yookpay.com`, and the admin panel on `ashtech-backadmin.yookpay.com`.

**Why:** The user explicitly defined these domain roles and clarified that the API hostname must handle API requests only, not display a portal.

**How to apply:** Route portal API requests to `https://api.yookpay.com`; keep each portal on its existing hostname and preserve its CDN settings. The API hostname should expose API/health responses only.
