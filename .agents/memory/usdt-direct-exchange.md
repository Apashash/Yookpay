---
name: Direct USDT wallet exchange
description: Rules for offering USDT in direct exchange selectors and applying admin rates.
---

Offer the user's global USDT wallet as a source or destination for supported direct-exchange routes. CDF↔USDT shares the same directional fee percentages as the existing CFA↔USDT grid rules. Enforce the configured XAF-based minimum on the server.

**Why:** The user wants USDT selectable with its token icon and expects the configured USDT fees and conversion minimum to apply; they approved using the same USDT fee rates for CDF.

**How to apply:** Keep selectable routes aligned with the configured fee rules. Reuse `CFA:USDT` and `USDT:CFA` for CDF in the corresponding directions. Derive the input-currency minimum from the configured XAF threshold using the applicable exchange rate; round USDT to cents and fiat to whole units.
