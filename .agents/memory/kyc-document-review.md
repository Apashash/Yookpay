---
name: Per-document KYC review
description: User-selected policy for reviewing and resubmitting YookPay identity and business documents.
---

Keep individual review available for each identity or business document. KYC approval requires all identity files. KYB normally requires every business file, but an admin may approve it with missing files only through an explicit override that requires and records a reason; absent files remain missing, and KYC must still be approved. The global rejection action requires a reason, applies it to every uploaded document in that category, and rejects the profile.

When a single file is rejected, provide a clear reason and allow the merchant to replace only that file; do not require unrelated documents to be uploaded again. Keep the profile pending until all required documents in that category are rejected; then automatically mark that KYC or KYB profile rejected. Re-uploading a rejected file returns that category to pending.

**Why:** the user wants both document-by-document review and profile-wide KYC/KYB actions that synchronize all documents with the profile status.

**How to apply:** Individual document actions and uploads remain scoped to one file. Global profile actions update documents only in the selected category. For a KYB override, record the missing document types and admin reason, and do not represent absent documents as uploaded. Do not modify the other category’s documents or status.
