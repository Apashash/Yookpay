---
name: PixPay production environment on Hostinger
description: A Hostinger Node.js worker can miss PIXPAY_ENV at startup even when it is configured in hPanel.
---

**Rule:** For YookPay, permit the production fallback only when the Hostinger MySQL driver and database URL are configured, at least one currency-specific PixPay key is present, and Replit runtime markers are absent. Do not depend only on `APP_URL` or `NODE_ENV` to identify this production runtime.

**Why:** Hostinger produced a live worker with the MySQL database and PixPay keys available but `PIXPAY_ENV` missing; the prior URL/runtime-name checks rejected it. The guarded fallback was deployed and the user confirmed the warning disappeared.

**How to apply:** If the warning returns, inspect the startup environment-resolution log first. Keep the fallback limited to Hostinger's database/provider markers and explicitly exclude Replit; never test by submitting a real payment.
