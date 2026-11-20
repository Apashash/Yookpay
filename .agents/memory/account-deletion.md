---
name: Account deletion policy
description: User choice between permanent deletion and retaining account history
---

Administrator-initiated account deletion should permanently erase the account and its associated data, rather than merely archive or close the account while retaining its history.

**Why:** When explicitly offered preservation of financial and KYC/KYB history versus permanent erasure, the user chose “Tout effacer définitivement”.

**How to apply:** Preserve this distinction from suspension. Require an explicit destructive confirmation and keep authorization checks on the server. Test with disposable accounts only, never existing customer accounts.

Do not create any new user accounts in this project, including QA or test accounts.

**Why:** The user explicitly instructed that no more accounts should be created after seeing QA accounts appear in the admin user list.

**How to apply:** Avoid registration-based tests. Prefer isolated unit tests, existing-account read-only checks, or non-persistent test fixtures. Ask before any test that would create a user account.
