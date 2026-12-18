---
name: Per-user provider defaults
description: YookPay's global provider grid remains the default unless an account has an explicit operation-specific override.
---

The global provider grid is the default for all users. A user's deposit or withdrawal provider override applies only to that user, country, operator, and operation. Provider overrides are independent of personal fee overrides; changing a provider must not create or modify personal fee records or affect another user's settings.

**Why:** the user clarified that the global grid was already configured and should remain the default for accounts without a personal provider selection.

**How to apply:** keep account-level provider choices in separate records keyed by user, country, operator, and deposit/withdrawal type. Resolve an explicit account override first, then fall back to the global grid.
