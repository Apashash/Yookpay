---
name: Country and operator catalogue
description: YookPay's database-backed display catalogue and its separation from payment-provider availability.
---

Use the database-backed country/operator catalogue for country names, flags, currencies, minimum amounts, and operator labels on fee, deposit, withdrawal, and public payment-link pages. Do not prefetch live provider availability just to render or select these lists. Validate the selected route on payment or withdrawal submission; explicit OTP-code requests may still check the selected route when requested.

**Why:** The user chose to centralize country/operator display data in the database and requested route validation only when the customer clicks to validate.

**How to apply:** Render country/operator options from the database catalogue immediately. A catalogue entry is not proof that its route is active; keep server-side provider checks immediately before creating a transaction.
