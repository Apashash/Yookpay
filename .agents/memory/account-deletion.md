---
name: Account deletion policy
description: User choice between permanent deletion and retaining account history
---

Administrator-initiated account deletion should permanently erase the account and its associated data, rather than merely archive or close the account while retaining its history. It must not require confirmation through the target user's email; keep administrator authentication and the shared action PIN. Self-service account deletion must also permanently erase the account after the user confirms with their current password and a one-time email code.

**Why:** The user chose “Tout effacer définitivement” when offered preservation versus permanent erasure, later requested email-code confirmation for self-service deletion, and specified that admin deletion must not depend on the target user's email.

**How to apply:** Preserve this distinction from suspension. Keep authorization checks on the server; admin deletion uses the administrator action PIN, while self-service deletion requires the password plus verified email code. Test with disposable accounts only, never existing customer accounts.

Do not create any new user accounts in this project, including QA or test accounts.

**Why:** The user explicitly instructed that no more accounts should be created after seeing QA accounts appear in the admin user list.

**How to apply:** Avoid registration-based tests. Prefer isolated unit tests, existing-account read-only checks, or non-persistent test fixtures. Ask before any test that would create a user account.
