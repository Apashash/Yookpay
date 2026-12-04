---
name: Sensitive account security codes
description: Email confirmation required for signed-in password changes and self-service account deletion
---

Changing a signed-in account password and deleting an account require the current password plus a one-time six-digit code sent to that account’s email. Complete neither action until the code is verified.

**Why:** The user explicitly requested email-code confirmation before either sensitive account action.

**How to apply:** Bind the code to the account and requested action, expire and consume it safely, limit verification and send attempts, and never log or expose the code outside its email and entry form.
