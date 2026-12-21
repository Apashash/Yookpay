---
name: Country and operator catalogue
description: YookPay's database-backed display catalogue and its separation from payment-provider availability.
---

Use the database-backed country/operator catalogue for country names, flags, currencies, minimum amounts, and operator labels on the fee grid, deposit, and withdrawal pages. Keep provider availability separate: only routes confirmed as active by the existing provider checks may be selected for payment.

**Why:** The user chose to centralize country and operator metadata in the database so those lists do not wait for provider checks to render.

**How to apply:** Read display metadata from the catalogue API. Never treat a catalogue entry as proof that a payment route is supported; preserve the live provider checks and payment-time validation.
