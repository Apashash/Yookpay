---
name: Per-user provider defaults
description: YookPay's global provider grid remains the default unless an account has an explicit operation-specific override.
---

The global provider grid is the default for all users. A user's deposit or withdrawal provider override applies only to that user, country, operator, and operation. Provider overrides are independent of personal fee overrides; changing a provider must not create or modify personal fee records or affect another user's settings.

Provider fees are shared globally by country, operator, provider, and operation (deposit or withdrawal). Changing a provider's fee affects every account using that provider on that route. A user's provider choice selects which shared fee applies; only the account's personal margin remains independently configurable.

A blank personal margin means to inherit the current global margin for that operation only. Clearing a deposit margin must not clear a separately configured withdrawal margin; provider overrides remain separate.

The admin fee grid is the single editing surface for global provider choices, provider fees, and margins. Editing these values from the grid must not navigate to a separate fee editor.

**Why:** the user confirmed that provider rates belong to the global route/provider configuration, while provider selection and personal margin remain account-specific, and asked to make all fee edits directly in the grid.

**How to apply:** keep account-level provider choices in separate records keyed by user, country, operator, and deposit/withdrawal type. Resolve an explicit account override first, then fall back to the global grid. Treat each nullable personal margin as an independent override and use the current global margin when it is blank. Resolve the provider fee from the selected provider's shared route rate, never from a per-account provider fee field. Keep editing controls on the global fee grid.
