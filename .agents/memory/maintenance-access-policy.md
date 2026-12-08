---
name: Maintenance access policy
description: Which YookPay pages and accounts remain available during platform maintenance.
---

During maintenance, keep `yookpay.com` and its public content accessible. Keep login and registration forms visible with a notice; rejected submissions for non-admin accounts then lead to the maintenance page. The user portal is blocked for regular users, while active administrators can use the admin portal and enrolled admins must still complete MFA. Suspend hosted payment-link pages and their checkout API routes for everyone, including admins.

**Why:** The user chose fixed maintenance behavior for each YookPay subdomain after the global gate incorrectly hid the landing page.

**How to apply:** Make the frontend gate hostname-aware, keep server-side account checks, and block public payment-link endpoints before the admin-session bypass.
