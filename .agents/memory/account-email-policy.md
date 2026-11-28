---
name: Account email policy
description: YookPay signup verification and the user's requested password-reset-by-email flow.
---

YookPay accounts remain active immediately after signup and do not require email verification. The user wants password reset to be a two-step flow: enter and verify the emailed six-digit code (the link pre-fills it), then open a separate screen to set and confirm a new password with show/hide controls. New account passwords and reset passwords must allow at least six characters, and validation errors should be visible. The user chose Resend; the production app runs on Hostinger.

**Why:** The user explicitly specified the reset screens, automatic code filling, password confirmation and visibility controls, and a six-character minimum for signup and reset.

**How to apply:** Keep reset codes single-use and expiring; store them as salted HMACs with the server secret and limit failed attempts. Put the auto-fill value in the URL fragment so it is not sent in HTTP requests. After a successful request, show the code form, verify the code before opening the separate password form, and display validation/server errors. Keep new-password rules consistent across signup, password changes, and reset. Respond identically whether an email exists and rate-limit requests. Send through Resend using credentials and a verified sender configured in Hostinger's API app environment; a Replit integration alone does not configure Hostinger. Do not add signup email verification unless separately requested. Keep unrelated payment-provider email fields and administrator MFA recovery intact.
