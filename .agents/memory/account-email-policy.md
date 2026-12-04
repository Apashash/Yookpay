---
name: Account email policy
description: YookPay signup verification and the user's requested password-reset-by-email flow.
---

YookPay accounts remain active immediately after signup and do not require email verification. The user wants password reset to be a two-step flow: the email link pre-fills both the account email and six-digit code, so the user only needs to click Continue; manual code entry remains available. The email must show a prominent clickable button and the full link as copyable text. Verification then opens a separate screen to set and confirm a new password with show/hide controls; mismatched confirmation must show a toast. New account passwords and reset passwords must allow at least six characters, and validation errors should be visible. The user chose Resend; the production app runs on Hostinger.

For a signed-in password change, require the current password and a one-time six-digit code sent to the account email before changing the password; see the account security-code policy.

**Why:** The user explicitly specified the reset screens, a clear email button plus a copyable link, automatic email and code filling from the email link, password confirmation and visibility controls with a mismatch toast, and a six-character minimum for signup and reset.

**How to apply:** Keep reset codes single-use and expiring; store them as salted HMACs with the server secret and limit failed attempts. Put the code and opaque email-resolver token in the URL fragment so neither is sent in HTTP requests; resolve the email only through the expiring token, never by adding the email address to the URL. After a successful request, show the code form, verify the code before opening the separate password form, and display validation/server errors. Keep new-password rules consistent across signup, password changes, and reset. Respond identically whether an email exists and rate-limit requests. Send through Resend using credentials and a verified sender configured in Hostinger's API app environment; a Replit integration alone does not configure Hostinger. Do not add signup email verification unless separately requested. Keep unrelated payment-provider email fields and administrator MFA recovery intact.
