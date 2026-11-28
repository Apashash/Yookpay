---
name: Account email policy
description: User's decision to remove SMTP-backed email verification and password recovery from YookPay.
---

YookPay accounts are active immediately after signup and do not require email verification. Email-based password recovery is unavailable; users who cannot sign in must contact support/admin. SMTP is not part of the application.

**Why:** The user explicitly chose to remove account verification and password-recovery email flows rather than configure SMTP.

**How to apply:** Keep Turnstile and rate limiting on public signup/login. Do not reintroduce email verification, password-reset email, or an SMTP dependency without the user's approval. Keep unrelated payment-provider email fields and administrator recovery flows intact.
