import { Router, type Request } from "express";
import { db } from "@workspace/db";
import { transactionsTable } from "@workspace/db/schema";
import { eq, or } from "drizzle-orm";
import { IziPayApiError, verifyIziPayWebhook } from "../lib/izichangepay";
import { reconcileIziPayTransaction } from "../lib/izipayReconciliation";
import { finalizeIziPayTransaction, updatePendingIziPayMetadata } from "../lib/izipaySettlement";
import { providerWebhookRateLimit } from "../middlewares/rateLimitMiddleware";

type RawBodyRequest = Request & { rawBody?: Buffer };

const router = Router();
router.use(providerWebhookRateLimit);

router.post("/webhook", async (req: RawBodyRequest, res) => {
  let event;
  try {
    event = verifyIziPayWebhook(
      req.rawBody,
      req.headers["x-izipay-signature"],
      req.headers["x-izipay-timestamp"],
    );
  } catch (error) {
    const status = error instanceof IziPayApiError ? error.statusCode : 400;
    req.log?.warn({ status, error }, "Rejected IziChangePay webhook signature or payload");
    res.status(status >= 500 ? 503 : status).json({ error: "InvalidWebhook" });
    return;
  }

  if (
    !event.event.startsWith("payment_intent.") &&
    !event.event.startsWith("dispute.") &&
    !event.event.startsWith("payout.")
  ) {
    res.status(200).json({ received: true, ignored: true });
    return;
  }

  const data = event.data;
  const object = data.object && typeof data.object === "object"
    ? data.object as Record<string, unknown>
    : {};
  const providerId = [
    data.intentId,
    data.payoutId,
    object.id,
  ].find((value): value is string => typeof value === "string" && value.length > 0);
  const merchantReference = [
    object.merchantReference,
    data.merchantReference,
  ].find((value): value is string => typeof value === "string" && value.length > 0);
  const lookups = [
    ...(providerId ? [eq(transactionsTable.providerReference, providerId)] : []),
    ...(merchantReference ? [eq(transactionsTable.reference, merchantReference)] : []),
  ];
  if (!lookups.length) {
    req.log?.warn({ event: event.event }, "IziChangePay webhook has no transaction reference");
    res.status(400).json({ error: "MissingTransactionReference" });
    return;
  }

  try {
    const [tx] = await db.select().from(transactionsTable)
      .where(lookups.length === 1 ? lookups[0] : or(...lookups)!)
      .limit(1);
    if (!tx) {
      // The provider retries non-2xx responses; this also covers a webhook that
      // arrives before the local provider reference has been saved.
      req.log?.warn({ event: event.event, providerId, merchantReference }, "IziChangePay transaction not found yet");
      res.status(503).json({ error: "TransactionNotReady" });
      return;
    }
    if (tx.status !== "PENDING") {
      res.status(200).json({ received: true, alreadyFinal: true });
      return;
    }

    // Always fetch the provider's current object. A retried webhook can carry
    // an older snapshot than the one most recently delivered.
    const reconciliation = await reconcileIziPayTransaction(tx);
    const metadataPatch = {
      ...reconciliation.metadataPatch,
      izipayWebhookLastEvent: event.event,
      izipayWebhookTimestamp: event.timestamp,
    };
    if (reconciliation.finalStatus) {
      await finalizeIziPayTransaction(
        tx.id,
        reconciliation.finalStatus,
        metadataPatch,
        reconciliation.depositAmounts,
      );
    } else {
      await updatePendingIziPayMetadata(tx.id, metadataPatch);
    }
    res.status(200).json({ received: true });
  } catch (error) {
    req.log?.error({ error, event: event.event, providerId, merchantReference }, "IziChangePay webhook reconciliation failed");
    res.status(503).json({ error: "WebhookReconciliationFailed" });
  }
});

export default router;
