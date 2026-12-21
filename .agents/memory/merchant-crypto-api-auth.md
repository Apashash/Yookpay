---
name: Merchant crypto API access
description: YookPay's merchant-facing crypto endpoints follow the existing Mobile Money API-key model.
---

Crypto deposits and withdrawals in the merchant API must use the same authentication model as Mobile Money: the merchant's PayIn API key for deposits and Payout API key for withdrawals.

**Why:** The user said to handle crypto operations exactly like Mobile Money in the merchant API documentation.

**How to apply:** Keep crypto endpoints under the merchant API, validate the key type, require the public account identifier to match the key owner, and retain the merchant verification and signed-notification rules used by adjacent operations.
