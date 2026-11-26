---
name: YookPay API domain
description: User's chosen API hostname and the requirement to keep existing portal CDN settings intact.
---

The user chose `api.yookpay.com` as the dedicated public API hostname.

**Why:** The user explicitly selected this hostname for YookPay's API after considering alternatives.

**How to apply:** Use this hostname for the API endpoint. Preserve the public, user-portal, and admin-portal domains and their CDN settings. Confirm any Payduna allowlisting requirement distinguishes the server hostname from its outbound IP.
