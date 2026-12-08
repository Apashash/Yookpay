---
name: MeSomb route catalog
description: MeSomb v1.1 route availability and the payout recipient-field mismatch in the official docs.
---

MeSomb v1.1 payment requests use the `/api/v1.1/payment/` path prefix. The payment documentation lists country and service enums for collect and deposit but does not define an account-specific live route catalog or a generic status endpoint as a route catalog. YookPay eligibility should combine those documented enums with its own country/operator routes and configured credentials. This makes a route selectable; it does not prove that the merchant's MeSomb account has activated that method.

**Why:** treating a guessed status endpoint as a catalog can return an empty list and hide every otherwise supported route.

**How to apply:** Keep the `/api` prefix in the URL and signature path. Use the documented enums unless MeSomb publishes a real account-level catalog. Confirm merchant-side activation separately before claiming a live route is ready.

The deposit endpoint's parameter table calls the recipient `payer`, while its official JavaScript SDK example calls it `receiver`. Keep YookPay's `receiver` field unless MeSomb clarifies the raw REST contract.

**Why:** the official schema and SDK example disagree, and changing a payout recipient field without provider confirmation risks failed or misdirected payouts.

**How to apply:** Recheck the current REST example and SDK contract before changing the payout recipient property; do not validate with a live payout without explicit authorization.

MeSomb requests must include the `X-MeSomb-Environment` routing header (`live` for the live application), alongside the application identifier and signed authorization. Keep the Application Key, Access Key, and Secret from the same application and environment.

**Why:** Omitting the environment header can make a valid live Access Key appear unknown to the API, producing `signature_access_key_not_found`.

**How to apply:** Set the environment header on every MeSomb API request, including read-only status checks, and use the provider's signing tool to determine which headers belong in the canonical signature.
