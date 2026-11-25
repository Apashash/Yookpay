---
name: AccountPe service coverage
description: The product rule for enabling AccountPe methods and preserving merchant-specific fees.
---

Enable AccountPe only for countries and payment methods returned by its live catalog. Do not activate unavailable methods or countries. Keep merchant-specific fee overrides separate and higher priority than global fee settings.

**Why:** the user asked to enable all AccountPe-supported services while leaving unsupported ones inactive, without disrupting personalized fees.

**How to apply:** refresh AccountPe's live country/method catalog when syncing global provider routes, and do not overwrite merchant-specific fee rows.
