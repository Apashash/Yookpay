---
name: Admin MFA availability
description: YookPay administrator sign-in behavior when the TOTP encryption key is absent.
---

An administrator who has not enabled MFA must be able to sign in without `ADMIN_TOTP_ENCRYPTION_KEY`. Keep TOTP and recovery-code verification mandatory for an administrator whose MFA is already enabled; never bypass an active second factor just to recover access.

**Why:** The user does not want to add the MFA encryption key in Hostinger and asked to remove the sign-in blockage caused by its absence.

**How to apply:** When changing administrator authentication, distinguish an unenrolled account from an enrolled one. Missing configuration may skip MFA setup for unenrolled accounts, but must fail closed for enabled MFA.
