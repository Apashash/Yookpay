---
name: Pending wallet balances
description: Product rule for showing pending deposits separately from settled wallet funds.
---

Pending deposits should appear in the matching currency-and-country wallet's pending balance. They must not increase the available or settled wallet balance until confirmed.

**Why:** The user expects an initiated deposit that is still pending to be visible as pending, without treating it as credited funds.

**How to apply:** Sum only transactions still marked pending, group fiat deposits by country and currency, and keep pending deposits distinct from funds locked for other operations.
