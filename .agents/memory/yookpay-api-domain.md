---
name: YookPay API domain
description: User's chosen API hostname and the requirement to keep existing portal CDN settings intact.
---

The user chose `api.yookpay.com` as the dedicated API-only hostname. The landing page stays on `yookpay.com`, the user backoffice on `backoffice-ashtech.yookpay.com`, and the admin panel on `ashtech-backadmin.yookpay.com`. On Hostinger, the four YookPay hosts share one document root, but Node.js environment variables are scoped to each app: values set on `yookpay.com` are not automatically visible to `api.yookpay.com`.

**Why:** The user explicitly defined these domain roles and clarified that the API hostname must handle API requests only, not display a portal. Hostinger's runtime logs also confirmed that the API process does not inherit environment variables configured on the root-domain app, even though both use the same files.

**How to apply:** Route portal API requests to `https://api.yookpay.com`; keep each portal on its existing hostname and preserve its CDN settings. Put API secrets and settings in the `api.yookpay.com` Node.js app. Since the YookPay hosts share files, normally build the root app once and restart the API process. If the root Git clone fails but an API Git build succeeds, it can publish the same shared files; restart the root Node.js process afterward. Do not run separate builds for the two `other`-type portal hosts.
