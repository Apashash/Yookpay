---
name: Account email policy
description: YookPay signup verification and the user's requested password-reset-by-email flow.
---

YookPay accounts remain active immediately after signup and do not require email verification. The user wants “Mot de passe oublié ?” to open a page that collects the account email, sends a password-reset email, and lets the recipient set a new password.

**Why:** The user clarified that a forgotten-password button should start a real email reset flow, not only display support instructions.

**How to apply:** Implement reset links as single-use, expiring tokens stored only as hashes, respond identically whether an email exists, and rate-limit requests. Use a connected transactional-email provider; keep provider credentials in secrets. Do not add signup email verification unless separately requested. Keep unrelated payment-provider email fields and administrator MFA recovery intact.
