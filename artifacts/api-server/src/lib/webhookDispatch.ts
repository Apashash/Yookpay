import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { logger } from "./logger";
import { getWebhookSigningSecretForMerchant, postSignedWebhook } from "./secureWebhookTarget";

export interface WebhookTxData {
  reference:   string;
  status:      string;
  type:        string;
  amount:      string;
  netAmount:   string;
  fee:         string;
  currency:    string;
  country:     string | null;
  operator:    string | null;
  phone:       string | null;
  createdAt:   string;
  updatedAt:   string;
}

export interface WebhookPayload {
  event:   string;
  sentAt:  string;
  data:    WebhookTxData;
}

/**
 * Fire-and-forget webhook dispatch.
 *
 * Priority:
 *  1. `notificationUrl` — per-transaction URL supplied in the original API
 *     request and stored in metadata (merchant API flow).
 *  2. User's saved `webhookUrl` — fallback for dashboard/payment-link flows.
 *
 * Never throws — failures are logged and silently swallowed so they never
 * block or break the caller (IPN handlers, expiry worker, etc.).
 */
export function dispatchWebhook(
  userId: number,
  payload: WebhookPayload,
  notificationUrl?: string | null,
): void {
  void (async () => {
    try {
      const [user] = await db
        .select({
          webhookUrl: usersTable.webhookUrl,
          webhookSecretVersion: usersTable.webhookSecretVersion,
        })
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      const url = notificationUrl ?? user?.webhookUrl ?? null;

      if (!url) return;

      const body   = JSON.stringify(payload);
      const secret = getWebhookSigningSecretForMerchant(
        userId,
        Number(user?.webhookSecretVersion ?? 0),
      );
      if (!secret) {
        logger.warn({ userId }, "Webhook not dispatched because signing is not configured");
        return;
      }
      const resp = await postSignedWebhook(url, body, payload.event, secret);
      if (resp.status >= 200 && resp.status < 300) {
        logger.info(
          { userId, host: resp.hostname, httpStatus: resp.status, event: payload.event },
          "Webhook dispatched",
        );
      } else {
        logger.warn(
          { userId, host: resp.hostname, httpStatus: resp.status, event: payload.event },
          "Webhook endpoint returned a non-success status",
        );
      }
    } catch (err) {
      logger.warn({ err, userId }, "Webhook dispatch failed (non-fatal)");
    }
  })();
}

/** Build a webhook payload from a raw transaction row. */
export function buildTxPayload(tx: {
  reference: string;
  status: string;
  type: string;
  amount: string;
  netAmount: string;
  fee: string;
  currency: string;
  country?: string | null;
  operator?: string | null;
  phone?: string | null;
  createdAt: Date;
  updatedAt: Date;
}): WebhookPayload {
  return {
    event:  "transaction.status_update",
    sentAt: new Date().toISOString(),
    data: {
      reference:  tx.reference,
      status:     tx.status,
      type:       tx.type,
      amount:     tx.amount,
      netAmount:  tx.netAmount,
      fee:        tx.fee,
      currency:   tx.currency,
      country:    tx.country ?? null,
      operator:   tx.operator ?? null,
      phone:      tx.phone ?? null,
      createdAt:  tx.createdAt.toISOString(),
      updatedAt:  tx.updatedAt.toISOString(),
    },
  };
}

/** Extract the notificationUrl stored in a transaction's metadata (if any). */
export function getNotificationUrl(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const url = (metadata as Record<string, unknown>).notificationUrl;
  return typeof url === "string" && url ? url : null;
}
