---
name: IziChangePay payment reconciliation
description: Webhook retry, payout finality, and irregular-payment rules for the IziChangePay API.
---

Verify IziChangePay webhooks against the exact raw body with HMAC-SHA256. The documentation describes retries of the same signed payload for up to 24 hours while also discussing a short anti-replay window. Reject timestamps too far in the future, but accept old valid signatures only when the handler fetches the provider’s current resource and applies an idempotent database transition.

Treat only `payout.confirmed` as a completed payout; `payout.failed` must release the reserved wallet amount once. An expired payment with `irregularStatus: pending_decision` is not a simple failure. For `irregularStatus: encashed`, credit `amountEncashed` (net of provider fees), not the rejected gross amount. A refund is complete only when its associated payout is confirmed.

Use a sandbox key for non-production environments and never let a live key create payments or payouts there. Keep the production key scoped to the production environment.

YookPay uses an IziChangePay production account; the user clarified that they work with production, not sandbox. Do not assume a sandbox key is available. Keep live calls blocked in development unless the user explicitly authorizes real operations from that preview.

**Why:** Provider retries and irregular-payment decisions can arrive late or out of order; trusting webhook snapshots or treating every expired intent as unpaid can duplicate credits or lose track of funds. A production key in development can create real transfers during testing.

**How to apply:** For every webhook, verify raw bytes, retrieve the current intent/payout, and guard wallet changes with a single final-state transition. Keep unresolved irregular payments pending for reconciliation. In YookPay’s Replit development preview, explain that the configured production account is blocked and ask before allowing real operations there.
