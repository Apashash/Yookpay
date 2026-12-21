---
name: Transaction minimums
description: YookPay's configured deposit and withdrawal thresholds by currency.
---

Deposit and withdrawal minimums are global per currency, with separate values for each operation. They are independent of provider fees and operator-specific margin rows.

**Why:** The user asked for minimums for XAF, XOF, CDF, USDT, and other supported currencies in the fee-grid page, not per operator.

**How to apply:** Keep the settings in the existing fee-grid area and enforce them server-side across portal, merchant, and payment-link payment flows. Keep provider-specific technical floors, such as card processing minimums, as additional constraints.
