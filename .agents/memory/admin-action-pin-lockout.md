---
name: Shared admin PIN lockout
description: Security rationale for blocking guesses against YookPay's shared admin action PIN.
---

The shared administrator action PIN is one site-wide secret. Failed guesses should contribute to one database-backed global lockout rather than separate per-IP or per-admin counters, because rotating the source IP or administrator account must not grant new guesses.

**Why:** The user explicitly requested bypass-resistant lockout. An IP-only limit resets when the source IP changes, and process memory resets on server restart.

**How to apply:** Any future PIN verifier must consult and update the shared lockout atomically, fail closed when persistence is unavailable, and issue no action token while the lockout is active.
