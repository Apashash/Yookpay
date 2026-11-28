---
name: Account email policy
description: YookPay signup verification and the user's requested password-reset-by-email flow.
---

YookPay accounts remain active immediately after signup and do not require email verification. The user wants reset emails to contain both a one-time six-digit code and a link that pre-fills the code when opened. The user chose Resend; the production app runs on Hostinger.

**Why:** The user explicitly requested manual entry of a six-digit code and automatic filling when the email link is opened.

**How to apply:** Keep reset codes single-use and expiring; store them as salted HMACs with the server secret and limit failed attempts. Put the auto-fill value in the URL fragment so it is not sent in HTTP requests. After a successful request, take the user to the reset form with the code field visible and show a generic sent notice there. Respond identically whether an email exists and rate-limit requests. Send through Resend using credentials and a verified sender configured in Hostinger's API app environment; a Replit integration alone does not configure Hostinger. Do not add signup email verification unless separately requested. Keep unrelated payment-provider email fields and administrator MFA recovery intact.
