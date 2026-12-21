---
name: Direct USDT wallet exchange
description: Rules for offering USDT in direct exchange selectors and applying admin rates.
---

Offer the user's global USDT wallet as a source or destination for direct exchange only when the admin fee grid defines that route. Apply the directional fee rule and enforce the configured XAF-based minimum on the server.

**Why:** The user wants USDT selectable with its token icon and expects the configured USDT fees and conversion minimum to apply.

**How to apply:** Keep selectable routes aligned with the configured fee rules. Derive the input-currency minimum from the configured XAF threshold using the applicable exchange rate; round USDT to cents and fiat to whole units.
