---
name: MeSomb route catalog
description: MeSomb v1.1 route availability and the payout recipient-field mismatch in the official docs.
---

The current public developer documentation uses `https://api.mesomb.com/v1.1/payment/...` without an extra `/api` prefix. The business-portal signature tool and npm SDK v3.0.2 use legacy `/api/v1.1` paths, and that SDK defaults to `https://mesomb.hachther.com` with HMAC-SHA1. Do not combine the legacy prefix or SDK behavior with the current API host without provider confirmation.

**Why:** MeSomb's public developer docs, business portal tool, and older SDK do not agree on host, path prefix, or signature algorithm; a mixed configuration can fail even when credentials are correct.

**How to apply:** When the user specifies the current public developer docs, follow its base URL and endpoint examples. Call out source conflicts instead of silently switching to a legacy SDK or path.

The payment documentation lists country and service enums for collect and deposit but does not define an account-specific live route catalog. Those enums and YookPay's own country/operator routes make a method selectable; they do not prove that the merchant's MeSomb account has activated it.

The public authentication guide says the environment is determined from the API key for signature diagnostics and that every `x-mesomb-*` header sent must be signed. The business portal example separately shows `X-MeSomb-Environment`; if YookPay sends it, include it in the canonical signed headers.

**Why:** the public guide and portal example differ on whether the environment header is needed, but the signing rule is explicit for any such header that is sent.

**How to apply:** Do not treat an old `signature_access_key_not_found` result as proof that an environment header is missing; confirm the exact request and signature before changing credentials or sending a live payment.

The public REST parameter table names the payout recipient `payer`, while the official JavaScript SDK example uses `receiver`. The SDK also uses a legacy host/path and HMAC-SHA1, so its behavior should not be mixed into current REST calls.

**Why:** the REST schema and SDK example disagree, and changing a payout recipient field without provider confirmation risks failed or misdirected payouts.

**How to apply:** Recheck the current REST schema and SDK contract before changing the payout recipient property; never validate with a live payout without explicit authorization.

Payment transaction webhooks expose `amount`, `fees`, and `trxamount`; the current event catalog describes `trxamount` as the amount after fees. Do not substitute one field for another in settlement checks without confirming how the requested fee mode is represented.

**Why:** a successful MeSomb collection can show distinct gross, net, and fee values, while YookPay must settle only the amount its transaction record expects.

**How to apply:** When a MeSomb amount comparison fails, inspect the expected amount and the webhook's `amount`, `fees`, and `trxamount` before changing wallet settlement logic.
