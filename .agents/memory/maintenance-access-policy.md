---
name: Maintenance access policy
description: Which YookPay pages and accounts remain available during platform maintenance.
---

During maintenance, keep the public landing page and the login and registration forms accessible with a notice. A rejected non-admin login or registration submission should then lead to the maintenance page. Active administrators must still be able to sign in, and enrolled admins must still complete MFA.

**Why:** The user explicitly requested that public and authentication pages stay visible while maintenance blocks regular access, without preventing admin recovery.

**How to apply:** Keep informational routes narrowly public, preserve server-side role checks, and trigger the maintenance redirect only after a login or registration request receives a maintenance response.
