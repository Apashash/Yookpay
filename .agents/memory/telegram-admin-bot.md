---
name: Telegram admin bot
description: Security boundary and scope for YookPay's Telegram administrator bot.
---

YookPay's Telegram bot may send administrator notifications and provide read-only reports and lookups to one paired, active administrator. Sensitive changes such as account bans, password resets, and exchange-rate changes must open the YookPay admin portal and retain its existing MFA and action-PIN checks. Do not request the administrator PIN in Telegram.

**Why:** the user chose portal validation for sensitive actions so the existing administrator protections remain active.

**How to apply:** keep Telegram commands read-only unless the user explicitly changes this policy; validate paired Telegram access against the active YookPay administrator account.
