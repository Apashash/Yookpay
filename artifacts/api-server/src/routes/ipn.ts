import { Router } from "express";
import { db, pgQuery } from "@workspace/db";
import { transactionsTable, walletsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { sql } from "drizzle-orm";
import type { Request, Response } from "express";
import { createAdminNotification, createNotification } from "../lib/notify";
import { dispatchWebhook, buildTxPayload, getNotificationUrl } from "../lib/webhookDispatch";
import { isMavianceSuccess, isMavianceFailed } from "../lib/maviance";
import { isEnkapSuccess, isEnkapFailed, getOrderStatusByReference } from "../lib/enkap";
import { getOrCreateWallet } from "../lib/wallets";
import { getDepositStatus, getPayoutStatus, pawaFinalStatus, pawaResultStatus } from "../lib/pawapay";
import { settleProviderTransaction } from "../lib/walletSettlement";
import { verifyTx as verifyMavianceTx } from "../lib/maviance";
import { getPixPayTransactionStatus } from "../lib/pixpay";
import { providerWebhookRateLimit } from "../middlewares/rateLimitMiddleware";
import {
  verifyAccountPePayoutWebhookHash,
  verifyAccountPeWebhookSignature,
} from "../lib/accountpe";
import {
  parsePaydunyaCallback,
  verifyPaydunyaHash,
} from "../lib/paydunya";
import { reconcilePaydunyaTransaction } from "../lib/paydunyaSettlement";
import {
  getMeSombWebhookSignatureFailure,
  meSombFinalStatus,
} from "../lib/mesomb";
import {
  getMeSombSettlementAmountDiagnostic,
  getMeSombSettlementFailureCode,
  getSafeMeSombLogReference,
} from "../lib/mesombSettlementErrors";
import { settleMeSombTransaction } from "../lib/mesombSettlement";
import {
  parseAfribapayTransaction,
  verifyAfribapayWebhookSignature,
} from "../lib/afribapay";
import { settleAfribapayResult } from "../lib/afribapaySettlement";
import { getProviderPayoutRequestReference } from "../lib/payoutRetryState";

const router = Router();
router.use(providerWebhookRateLimit);

async function findTransactionByRequestReference(
  reference: string,
): Promise<typeof transactionsTable.$inferSelect | undefined> {
  const [original] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.reference, reference))
    .limit(1);
  if (original) return original;

  const retryMatch = await pgQuery<{ id: number | string }>(
    `SELECT id FROM transactions
     WHERE type = 'WITHDRAWAL'
       AND (
         metadata ->> 'providerActiveRetryReference' = $1
         OR metadata ->> 'providerRetryAttempts' LIKE $2
       )
     ORDER BY updated_at DESC
     LIMIT 1`,
    [reference, `%${reference}%`],
  );
  const id = Number(retryMatch.rows[0]?.id);
  if (!Number.isInteger(id) || id <= 0) return undefined;
  const [retry] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, id))
    .limit(1);
  return retry;
}

router.post("/afribapay", async (req: Request, res: Response) => {
  const request = req as Request & { rawBody?: Buffer };
  const apiKey = process.env.AFRIBAPAY_API_KEY;
  if (!verifyAfribapayWebhookSignature(
    request.rawBody,
    req.headers["afribapay-sign"],
    apiKey,
  )) {
    res.status(apiKey ? 401 : 503).json({
      ok: false,
      error: apiKey ? "invalid_signature" : "webhook_secret_not_configured",
    });
    return;
  }

  let event;
  try {
    event = parseAfribapayTransaction(req.body);
  } catch {
    res.status(400).json({ ok: false, error: "invalid_payload" });
    return;
  }
  const orderId = String(event.order_id ?? "").trim();
  if (!orderId) {
    res.status(400).json({ ok: false, error: "missing_order_id" });
    return;
  }

  try {
    const tx = await findTransactionByRequestReference(orderId);
    if (!tx) {
      res.status(404).json({ ok: false, error: "transaction_not_found" });
      return;
    }
    const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
    if (String(metadata.provider ?? "").toUpperCase() !== "AFRIBAPAY") {
      res.status(409).json({ ok: false, error: "provider_mismatch" });
      return;
    }
    if (tx.status !== "PENDING") {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }

    const result = await settleAfribapayResult(tx, event, {
      requireCallbackFields: event.status !== "PENDING",
    });
    req.log?.info(
      { transactionId: tx.id, status: result.status, settled: result.settled },
      "Afribapay webhook processed",
    );
    res.status(200).json({ ok: true, processed: result.status, settled: result.settled });
  } catch (error) {
    req.log?.warn({ error, orderId }, "Afribapay webhook rejected or not yet reconciled");
    res.status(400).json({ ok: false, error: "transaction_validation_failed" });
  }
});

router.post("/mesomb", async (req: Request, res: Response) => {
  const request = req as Request & { rawBody?: Buffer };
  const secret = process.env.MESOMB_WEBHOOK_SECRET;
  const signatureFailure = getMeSombWebhookSignatureFailure({
    rawBody: request.rawBody,
    signatureHeader: req.headers["x-mesomb-webhook-signature"],
    timestampHeader: req.headers["x-mesomb-webhook-request-timestamp"],
    secret,
  });
  if (signatureFailure) {
    req.log?.warn(
      {
        reason: signatureFailure,
        rawBodyBytes: request.rawBody?.length ?? 0,
        hasSignatureHeader: Boolean(req.headers["x-mesomb-webhook-signature"]),
        hasTimestampHeader: Boolean(req.headers["x-mesomb-webhook-request-timestamp"]),
        secretHasOuterWhitespace: Boolean(secret && secret !== secret.trim()),
      },
      `MeSomb webhook signature rejected: ${signatureFailure}`,
    );
    res.status(secret ? 401 : 503).json({
      ok: false,
      error: secret ? "invalid_signature" : "webhook_secret_not_configured",
    });
    return;
  }

  const body = req.body as {
    id?: string;
    event_type?: string;
    type?: string;
    data?: { object?: Record<string, unknown> };
  };
  const eventType = String(body?.event_type ?? body?.type ?? "").toLowerCase();
  if (![
    "payment.transaction.success",
    "payment.transaction.succeeded",
    "payment.transaction.failed",
  ].includes(eventType)) {
    res.status(200).json({ ok: true, note: "unsupported_event_ignored" });
    return;
  }

  const providerTransaction = body.data?.object;
  const reference = typeof providerTransaction?.reference === "string"
    ? providerTransaction.reference.trim()
    : "";
  const eventIdHeader = req.headers["x-mesomb-webhook-event-id"];
  const headerEventId = (Array.isArray(eventIdHeader) ? eventIdHeader[0] : eventIdHeader)?.trim();
  const bodyEventId = typeof body.id === "string" ? body.id.trim() : "";
  if (!headerEventId && !bodyEventId) {
    res.status(400).json({ ok: false, error: "missing_event_id" });
    return;
  }
  if (headerEventId && bodyEventId && headerEventId !== bodyEventId) {
    res.status(400).json({ ok: false, error: "event_id_mismatch" });
    return;
  }
  const eventId = headerEventId || bodyEventId;
  const status = String(providerTransaction?.status ?? "").toUpperCase();
  const finalStatus = meSombFinalStatus(status);
  if (!reference || !providerTransaction) {
    res.status(400).json({ ok: false, error: "invalid_transaction_event" });
    return;
  }
  if (!finalStatus) {
    res.status(400).json({ ok: false, error: "non_final_status_for_terminal_event" });
    return;
  }
  if (
    (eventType === "payment.transaction.success" || eventType === "payment.transaction.succeeded") &&
    finalStatus !== "SUCCESS"
  ) {
    res.status(400).json({ ok: false, error: "event_status_mismatch" });
    return;
  }
  if (eventType === "payment.transaction.failed" && finalStatus !== "FAILED") {
    res.status(400).json({ ok: false, error: "event_status_mismatch" });
    return;
  }

  let processingStage = "transaction_lookup";
  try {
    const tx = await findTransactionByRequestReference(reference);
    if (!tx) {
      res.status(200).json({ ok: false, reason: "transaction_not_found" });
      return;
    }
    const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
    if (
      String(metadata.provider ?? "").toUpperCase() !== "MESOMB" ||
      !["DEPOSIT", "WITHDRAWAL"].includes(tx.type)
    ) {
      res.status(200).json({ ok: false, reason: "provider_or_type_mismatch" });
      return;
    }
    if (metadata.mesombLastWebhookEventId === eventId) {
      res.status(200).json({ ok: true, note: "duplicate_event" });
      return;
    }
    if (tx.status !== "PENDING") {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }

    processingStage = "transaction_settlement";
    await settleMeSombTransaction(tx, {
      ...providerTransaction,
      pk: typeof providerTransaction.pk === "string"
        ? providerTransaction.pk
        : undefined,
      status: finalStatus,
      reference,
    }, eventId);
    res.status(200).json({ ok: true, processed: finalStatus });
  } catch (error) {
    const failureCode = getMeSombSettlementFailureCode(error);
    const amountDiagnostic = getMeSombSettlementAmountDiagnostic(error);
    const safeReference = getSafeMeSombLogReference(reference);
    const amountDetails = amountDiagnostic ? ` ${amountDiagnostic}` : "";
    req.log?.error(
      {
        reference,
        eventId,
        processingStage,
        failureCode,
        ...(amountDiagnostic ? { amountDiagnostic } : {}),
      },
      `MeSomb webhook processing failed ref=${safeReference} stage=${processingStage} code=${failureCode}${amountDetails}; returning 503`,
    );
    res.status(503).json({ ok: false, error: "temporary_processing_failure" });
  }
});

router.get("/paydunya/return", async (req: Request, res: Response) => {
  const token = typeof req.query["token"] === "string" ? req.query["token"].trim() : "";
  const reference = typeof req.query["reference"] === "string" ? req.query["reference"].trim() : "";
  let tx: typeof transactionsTable.$inferSelect | undefined;
  if (token || reference) {
    try {
      if (token) {
        [tx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.providerReference, token))
          .limit(1);
      }
      if (!tx && reference) {
        [tx] = await db.select().from(transactionsTable)
          .where(eq(transactionsTable.reference, reference))
          .limit(1);
      }
      if (tx && String((tx.metadata as Record<string, unknown> | null)?.provider ?? "").toUpperCase() === "PAYDUNYA") {
        await reconcilePaydunyaTransaction(tx);
      } else {
        tx = undefined;
      }
    } catch (err) {
      req.log?.warn({ err }, "PayDunya return status could not be verified immediately");
    }
  }

  const metadata = (tx?.metadata as Record<string, unknown> | null) ?? {};
  const paymentLinkToken = typeof metadata.paymentLinkToken === "string" ? metadata.paymentLinkToken : "";
  if (paymentLinkToken && tx) {
    const yookLinkBase = (process.env["YOOKLINK_BASE_URL"]?.trim() || "https://pay.yookpay.com").replace(/\/+$/, "");
    const yookLinkUrl = new URL(`/pay/${encodeURIComponent(paymentLinkToken)}`, yookLinkBase);
    yookLinkUrl.searchParams.set("tx", String(tx.id));
    res.redirect(302, yookLinkUrl.toString());
    return;
  }

  const returnBase = process.env["PAYDUNYA_RETURN_BASE_URL"] ??
    process.env["APP_URL"] ??
    "https://backoffice-ashtech.yookpay.com";
  const returnUrl = new URL("/transactions", returnBase);
  if (tx?.reference) returnUrl.searchParams.set("reference", tx.reference);
  res.redirect(302, returnUrl.toString());
});

router.post("/paydunya", async (req: Request, res: Response) => {
  const payload = parsePaydunyaCallback(req.body);
  if (!payload) {
    res.status(400).json({ ok: false, error: "invalid_callback" });
    return;
  }
  if (!verifyPaydunyaHash(payload["hash"])) {
    const configured = Boolean(process.env["PAYDUNYA_MASTER_KEY"]?.trim());
    res.status(configured ? 401 : 503).json({
      ok: false,
      error: configured ? "invalid_signature" : "webhook_not_configured",
    });
    return;
  }

  const token = typeof payload["token"] === "string"
    ? payload["token"].trim()
    : typeof payload["disburse_invoice"] === "string"
      ? payload["disburse_invoice"].trim()
      : "";
  if (!token) {
    res.status(200).json({ ok: true, note: "provider_token_missing" });
    return;
  }

  try {
    const [tx] = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.providerReference, token))
      .limit(1);
    if (!tx) {
      res.status(200).json({ ok: false, reason: "transaction_not_found" });
      return;
    }
    const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
    if (String(metadata.provider ?? "").toUpperCase() !== "PAYDUNYA") {
      res.status(200).json({ ok: false, reason: "provider_mismatch" });
      return;
    }
    const result = await reconcilePaydunyaTransaction(tx);
    res.status(200).json({ ok: true, result });
  } catch (err) {
    req.log?.error({ err }, "PayDunya IPN processing error");
    res.status(503).json({ ok: false, error: "status_verification_failed" });
  }
});

// pawaPay callbacks are matched by their immutable provider UUID. Only final
// COMPLETED/FAILED states can settle a YookPay transaction.
router.post("/pawapay", async (req: Request, res: Response) => {
  const body = req.body as { depositId?: string; payoutId?: string; status?: string; failureReason?: unknown };
  const providerReference = body.depositId ?? body.payoutId;
  if (!providerReference) { res.status(200).json({ ok: true, note: "invalid_reference" }); return; }
  try {
    const [tx] = await db.select().from(transactionsTable).where(eq(transactionsTable.providerReference, providerReference)).limit(1);
    if (!tx) { res.status(200).json({ ok: false, reason: "not_found" }); return; }

    // Never trust the unauthenticated callback body for a financial state
    // transition. Re-read the immutable transaction from pawaPay with our
    // bearer token and settle only the authoritative final state.
    const verifiedResult = pawaResultStatus(
      tx.type === "WITHDRAWAL"
        ? await getPayoutStatus(providerReference)
        : await getDepositStatus(providerReference),
    );
    const status = pawaFinalStatus(verifiedResult.status);
    if (!status) { res.status(200).json({ ok: true, note: "verified_non_final_state" }); return; }

    const claimed = await settleProviderTransaction(tx.id, status);
    if (!claimed) { res.status(200).json({ ok: true, note: "already_processed" }); return; }
    dispatchWebhook(tx.userId, buildTxPayload({ ...tx, status, updatedAt: new Date() }), getNotificationUrl(tx.metadata));
    // Financial movement is already in the durable ledger transaction.
    await handleWalletAndNotify(tx, status, false, false, req.log);
    res.status(200).json({ ok: true, processed: status });
  } catch (err) { req.log?.error({ err, providerReference }, "pawaPay IPN processing error"); res.status(500).json({ ok: false, error: "processing_error" }); }
});

// AccountPe/Swychr status callbacks are accepted only when the v2 raw-body
// signature and timestamp are valid. The transaction settlement helper is
// idempotent, so provider retries cannot credit a wallet twice.
router.get("/accountpe", (req: Request, res: Response) => {
  const appBase = process.env.ACCOUNTPE_CALLBACK_BASE_URL ?? process.env.APP_URL;
  if (!appBase || !/^https:\/\//i.test(appBase)) {
    res.status(503).send("Retour de paiement indisponible.");
    return;
  }
  const returnUrl = new URL("/transactions", appBase);
  const reference = typeof req.query.transaction_id === "string"
    ? req.query.transaction_id
    : typeof req.query.reference === "string"
      ? req.query.reference
      : "";
  if (/^[A-Z0-9_-]{1,80}$/i.test(reference)) returnUrl.searchParams.set("reference", reference);
  res.redirect(302, returnUrl.toString());
});

router.post("/accountpe", async (req: Request, res: Response) => {
  const request = req as Request & { rawBody?: Buffer };
  const body = req.body as {
    event?: string;
    status?: string;
    data?: { data?: { attributes?: {
      id?: number | string;
      transaction_id?: string;
      amount?: number | string;
      currency_code?: string;
      country_code?: string;
      status?: number | string;
      commission?: number | string;
      payment_method?: string;
      mobile_no?: string;
    } } };
  };

  if (body?.event === "payout_status_updated") {
    const expectedHash = process.env.ACCOUNTPE_PAYOUT_WEBHOOK_HASH;
    const validHash = verifyAccountPePayoutWebhookHash({
      hashHeader: req.headers["webhook-hash"],
      expectedHash,
    });
    if (!validHash) {
      res.status(expectedHash ? 401 : 503).json({
        ok: false,
        error: expectedHash ? "invalid_payout_webhook_hash" : "payout_webhook_hash_not_configured",
      });
      return;
    }

    const attributes = body.data?.data?.attributes;
    const reference = attributes?.transaction_id;
    if (!reference) {
      res.status(200).json({ ok: true, note: "payout_reference_missing" });
      return;
    }
    const statusCode = Number(attributes.status);
    const statusText = String(body.status ?? attributes.status ?? "").toUpperCase();
    const finalStatus = statusCode === 1 || statusText === "SUCCESS"
      ? "SUCCESS"
      : statusCode === 2 || ["FAILED", "REFUNDED"].includes(statusText)
        ? "FAILED"
        : null;
    if (!finalStatus) {
      res.status(200).json({ ok: true, note: "payout_non_final_state_ignored" });
      return;
    }

    try {
      const tx = await findTransactionByRequestReference(reference);
      if (!tx) {
        res.status(200).json({ ok: false, reason: "payout_transaction_not_found" });
        return;
      }
      const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
      if (String(metadata.provider ?? "").toUpperCase() !== "ACCOUNTPE" || tx.type !== "WITHDRAWAL") {
        res.status(200).json({ ok: false, reason: "payout_provider_or_type_mismatch" });
        return;
      }
      const expectedAmount = Number(metadata.providerAmount ?? tx.netAmount);
      const receivedAmount = Number(attributes.amount);
      if (!Number.isFinite(receivedAmount) || Math.abs(receivedAmount - expectedAmount) > 0.01 ||
          (attributes.currency_code && attributes.currency_code.toUpperCase() !== tx.currency.toUpperCase()) ||
          (attributes.country_code && attributes.country_code.toUpperCase() !== String(tx.country ?? "").toUpperCase())) {
        req.log?.warn({ reference }, "AccountPe payout webhook amount or currency did not match transaction");
        res.status(200).json({ ok: false, reason: "payout_transaction_details_mismatch" });
        return;
      }
      if (tx.status !== "PENDING") {
        res.status(200).json({ ok: true, note: "already_processed" });
        return;
      }

      const claimed = await settleProviderTransaction(tx.id, finalStatus);
      if (!claimed) {
        res.status(200).json({ ok: true, note: "already_processed" });
        return;
      }
      const updatedAt = new Date();
      const updatedMetadata = {
        ...metadata,
        accountPePayoutStatus: statusText || statusCode,
        accountPePayoutCommission: attributes.commission,
        accountPePayoutWebhookReceivedAt: updatedAt.toISOString(),
      };
      await db.update(transactionsTable).set({
        providerReference: attributes.id == null ? tx.providerReference : String(attributes.id),
        metadata: updatedMetadata,
        updatedAt,
      }).where(eq(transactionsTable.id, tx.id));
      dispatchWebhook(
        tx.userId,
        buildTxPayload({ ...tx, status: finalStatus, updatedAt }),
        getNotificationUrl(updatedMetadata),
      );
      await createNotification(
        tx.userId,
        "WITHDRAWAL",
        finalStatus === "SUCCESS" ? "Retrait envoyé ✓" : "Retrait échoué",
        finalStatus === "SUCCESS"
          ? `${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} a été envoyé au numéro Mobile Money indiqué.`
          : `Le retrait de ${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} a échoué. Le montant réservé a été recrédité.`,
        tx.id,
      );
      res.status(200).json({ ok: true, processed: finalStatus });
    } catch (err) {
      req.log?.error({ err, reference }, "AccountPe payout webhook processing error");
      res.status(500).json({ ok: false, error: "processing_error" });
    }
    return;
  }

  const validSignature = verifyAccountPeWebhookSignature({
    rawBody: request.rawBody,
    timestampHeader: req.headers["x-webhook-timestamp"],
    signatureHeader: req.headers["x-webhook-signature-v2"],
    secret: process.env.ACCOUNTPE_WEBHOOK_SECRET,
  });
  if (!validSignature) {
    res.status(process.env.ACCOUNTPE_WEBHOOK_SECRET ? 401 : 503).json({
      ok: false,
      error: process.env.ACCOUNTPE_WEBHOOK_SECRET ? "invalid_signature" : "webhook_secret_not_configured",
    });
    return;
  }

  const attributes = body?.data?.data?.attributes;
  if (body?.event !== "payment_link_status_updated" || !attributes?.transaction_id) {
    res.status(200).json({ ok: true, note: "unsupported_or_incomplete_event" });
    return;
  }

  const reference = attributes.transaction_id;
  const statusCode = Number(attributes.status);
  if (statusCode === 0 || statusCode === 4) {
    res.status(200).json({ ok: true, note: "non_final_state_ignored" });
    return;
  }
  const finalStatus = statusCode === 1
    ? "SUCCESS"
    : [2, 3, 5, 6].includes(statusCode)
      ? "FAILED"
      : null;
  if (!finalStatus) {
    res.status(200).json({ ok: true, note: "unknown_state_ignored" });
    return;
  }

  try {
    const tx = await findTransactionByRequestReference(reference);
    if (!tx) {
      res.status(200).json({ ok: false, reason: "transaction_not_found" });
      return;
    }

    const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
    if (String(metadata.provider ?? "").toUpperCase() !== "ACCOUNTPE" || tx.type !== "DEPOSIT") {
      res.status(200).json({ ok: false, reason: "provider_or_type_mismatch" });
      return;
    }
    if (tx.status !== "PENDING") {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }

    const expectedAmount = Number(metadata.providerAmount ?? tx.amount);
    const receivedAmount = Number(attributes.amount);
    if (!Number.isFinite(receivedAmount) || Math.abs(receivedAmount - expectedAmount) > 0.01 ||
        (attributes.currency_code && attributes.currency_code.toUpperCase() !== tx.currency.toUpperCase()) ||
        (attributes.country_code && attributes.country_code.toUpperCase() !== String(tx.country ?? "").toUpperCase())) {
      req.log?.warn({ reference }, "AccountPe webhook amount or currency did not match transaction");
      res.status(200).json({ ok: false, reason: "transaction_details_mismatch" });
      return;
    }

    const claimed = await settleProviderTransaction(tx.id, finalStatus);
    if (!claimed) {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }
    const updatedAt = new Date();
    await db.update(transactionsTable).set({
      providerReference: attributes.id == null ? tx.providerReference : String(attributes.id),
      metadata: { ...metadata, accountPeStatus: statusCode, accountPeWebhookReceivedAt: updatedAt.toISOString() },
      updatedAt,
    }).where(eq(transactionsTable.id, tx.id));

    dispatchWebhook(tx.userId, buildTxPayload({ ...tx, status: finalStatus, updatedAt }), getNotificationUrl(tx.metadata));
    const isPaymentLink = Boolean(metadata.paymentLinkId);
    const linkTitle = typeof metadata.paymentLinkTitle === "string" ? metadata.paymentLinkTitle : "";
    if (finalStatus === "SUCCESS") {
      await createNotification(
        tx.userId,
        isPaymentLink ? "PAYMENT_LINK" : "DEPOSIT",
        isPaymentLink ? "Paiement YookLink reçu ✓" : "Dépôt confirmé ✓",
        isPaymentLink
          ? `Vous avez reçu ${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} via le lien${linkTitle ? ` « ${linkTitle} »` : ""}.`
          : `Votre dépôt de ${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} a bien été reçu.`,
        tx.id,
      );
    } else {
      await createNotification(
        tx.userId,
        "DEPOSIT",
        "Dépôt échoué",
        `Votre dépôt de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} n’a pas pu être traité.`,
        tx.id,
      );
    }
    res.status(200).json({ ok: true, processed: finalStatus });
  } catch (err) {
    req.log?.error({ err, reference }, "AccountPe webhook processing error");
    res.status(500).json({ ok: false, error: "processing_error" });
  }
});

// ─── PixPay IPN ───────────────────────────────────────────────────────────────

interface PixPayIpnBody {
  transaction_id?: string;
  amount?: number;
  state?: string;
  error?: string;
  response?: string;
  custom_data?: string;
  hash?: string;
  sms_link?: string;
}

router.post("/pixpay", async (req: Request, res: Response) => {
  const body = req.body as PixPayIpnBody;

  req.log?.info({ pixId: body.transaction_id, state: body.state, ref: body.custom_data }, "PixPay IPN received");

  const reference = body.custom_data;
  if (!reference || !body.transaction_id) {
    res.status(200).json({ ok: false, reason: "no_reference" });
    return;
  }

  try {
    const tx = await findTransactionByRequestReference(reference);

    if (!tx) {
      req.log?.warn({ reference }, "PixPay IPN: transaction not found");
      res.status(200).json({ ok: false, reason: "not_found" });
      return;
    }

    const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
    if (
      String(metadata.provider ?? "").toUpperCase() !== "PIXPAY" ||
      !tx.providerReference ||
      tx.providerReference !== body.transaction_id
    ) {
      req.log?.warn({ txId: tx.id }, "PixPay IPN rejected because provider reference did not match");
      res.status(200).json({ ok: false, reason: "provider_reference_mismatch" });
      return;
    }

    if (tx.status !== "PENDING") {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }

    // The callback body is unsigned. Fetch the current transaction directly
    // from PixPay and never use the callback's claimed state to move money.
    const verified = await getPixPayTransactionStatus(tx.providerReference, tx.currency);
    if (!verified) {
      res.status(503).json({ ok: false, error: "provider_status_unavailable" });
      return;
    }
    const newStatus = verified.isSuccess ? "SUCCESS" : verified.isFailed ? "FAILED" : null;
    if (!newStatus) {
      res.status(200).json({ ok: true, note: "verified_non_final_state" });
      return;
    }

    const claimed = await settleProviderTransaction(tx.id, newStatus);
    if (!claimed) {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }
    const updatedAt = new Date();
    const [settledTx] = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.id, tx.id))
      .limit(1);
    const latestMetadata = (settledTx?.metadata as Record<string, unknown> | null) ?? metadata;
    const settledMetadata = {
      ...latestMetadata,
      pixState: verified.state,
      ipnClaimedState: body.state,
      ipnReceivedAt: updatedAt.toISOString(),
    };
    await db.update(transactionsTable)
      .set({ metadata: settledMetadata, updatedAt })
      .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, newStatus)));

    dispatchWebhook(tx.userId, buildTxPayload({ ...tx, status: newStatus, updatedAt }), getNotificationUrl(settledMetadata));
    await handleWalletAndNotify(tx, newStatus, false, false, req.log);

    res.status(200).json({ ok: true, processed: newStatus });
  } catch (err) {
    req.log?.error({ err, reference }, "PixPay IPN processing error");
    res.status(500).json({ ok: false, error: "processing_error" });
  }
});

// ─── Maviance IPN ─────────────────────────────────────────────────────────────

interface MavianceIpnBody {
  payToken?:   string;
  trid?:       string;         // our reference (YKP-XXXXX)
  status?:     string;
  amount?:     number;
  fees?:       number;
  currency?:   string;
  errorCode?:  string;
  message?:    string;
}

router.post("/maviance", async (req: Request, res: Response) => {
  const body = req.body as MavianceIpnBody;

  req.log?.info(
    { payToken: body.payToken, trid: body.trid, status: body.status },
    "Maviance IPN received"
  );

  // trid is our internal reference set during quote/collect
  const reference = body.trid;
  if (!reference) {
    res.status(200).json({ ok: false, reason: "no_reference" });
    return;
  }

  try {
    const tx = await findTransactionByRequestReference(reference);

    if (!tx) {
      req.log?.warn({ reference }, "Maviance IPN: transaction not found");
      res.status(200).json({ ok: false, reason: "not_found" });
      return;
    }

    const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
    if (String(metadata.provider ?? "").toUpperCase() !== "MAVIANCE") {
      res.status(200).json({ ok: false, reason: "provider_mismatch" });
      return;
    }
    if (tx.status !== "PENDING") {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }

    // Maviance's IPN body is not treated as authoritative. Re-read the
    // transaction from Maviance and match its reference before settlement.
    const providerRequestReference = getProviderPayoutRequestReference(metadata, tx.reference);
    const verified = await verifyMavianceTx(providerRequestReference);
    if (
      !verified ||
      verified.trid !== providerRequestReference ||
      (tx.providerReference && verified.payToken && tx.providerReference !== verified.payToken) ||
      (body.payToken && tx.providerReference && body.payToken !== tx.providerReference)
    ) {
      res.status(503).json({ ok: false, error: "provider_status_unavailable" });
      return;
    }
    const rawStatus = verified.status.trim();
    const isSuccess = isMavianceSuccess(rawStatus);
    const isFailed = isMavianceFailed(rawStatus);
    const newStatus = isSuccess ? "SUCCESS" : isFailed ? "FAILED" : null;
    if (!newStatus) {
      res.status(200).json({ ok: true, note: "verified_non_final_state" });
      return;
    }

    const claimed = await settleProviderTransaction(tx.id, newStatus);
    if (!claimed) {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }
    const updatedAt = new Date();
    const [settledTx] = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.id, tx.id))
      .limit(1);
    const latestMetadata = (settledTx?.metadata as Record<string, unknown> | null) ?? metadata;
    const settledMetadata = {
      ...latestMetadata,
      mavianceStatus: rawStatus,
      mavianceErrorCode: verified.errorCode ?? body.errorCode,
      mavianceMessage: verified.message ?? body.message,
      ipnReceivedAt: updatedAt.toISOString(),
    };
    await db.update(transactionsTable)
      .set({ metadata: settledMetadata, updatedAt })
      .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, newStatus)));

    dispatchWebhook(tx.userId, buildTxPayload({ ...tx, status: newStatus, updatedAt }), getNotificationUrl(settledMetadata));
    await handleWalletAndNotify(tx, newStatus, false, false, req.log);

    res.status(200).json({ ok: true, processed: newStatus });
  } catch (err) {
    req.log?.error({ err, reference }, "Maviance IPN processing error");
    res.status(500).json({ ok: false, error: "processing_error" });
  }
});

// ─── E-nkap (card) IPN ───────────────────────────────────────────────────────

interface EnkapIpnBody {
  payToken?:     string;
  orderRef?:     string;  // our reference (may be passed in redirectUrl query params instead)
  trid?:         string;
  status?:       string;
  amount?:       number;
  currency?:     string;
  errorCode?:    string;
  message?:      string;
}

async function handleEnkapNotification(
  req: Request,
  res: Response,
  reference: string | undefined,
  rawStatusIn: string,
  payToken?: string,
): Promise<void> {
  req.log?.info({ payToken, reference, status: rawStatusIn }, "E-nkap ITN received");

  if (!reference) {
    res.status(200).json({ ok: false, reason: "no_reference" });
    return;
  }

  let rawStatus = rawStatusIn.trim();
  let isSuccess = isEnkapSuccess(rawStatus) || isMavianceSuccess(rawStatus);
  let isFailed  = isEnkapFailed(rawStatus) || isMavianceFailed(rawStatus);

  // Recommended by the e-nkap doc: on notification, re-query the payment
  // status server-side before trusting it (the ITN body is unsigned).
  if (isSuccess || isFailed) {
    // Fail-closed: the ITN body is unsigned, so any final status (success OR
    // failure) is only honored if the server-side status check confirms it.
    // If verification is unavailable, ignore the ITN (e-nkap retries, and the
    // polling endpoints will pick it up later).
    let verified: Awaited<ReturnType<typeof getOrderStatusByReference>> | null = null;
    try {
      verified = await getOrderStatusByReference(reference);
    } catch (err) {
      req.log?.warn({ reference, err }, "E-nkap ITN: status re-verification failed");
    }
    if (verified && typeof verified.paymentStatus === "string") {
      rawStatus = verified.paymentStatus;
      isSuccess = isEnkapSuccess(rawStatus);
      isFailed  = isEnkapFailed(rawStatus);
    } else {
      res.status(200).json({ ok: true, note: "verification_unavailable_ignored" });
      return;
    }
  }

  if (!isSuccess && !isFailed) {
    res.status(200).json({ ok: true, note: "intermediate_state_ignored" });
    return;
  }

  try {
    const [tx] = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.reference, reference))
      .limit(1);

    if (!tx) {
      req.log?.warn({ reference }, "E-nkap IPN: transaction not found");
      res.status(200).json({ ok: false, reason: "not_found" });
      return;
    }

    if (tx.status !== "PENDING") {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }

    const newStatus = isSuccess ? "SUCCESS" : "FAILED";
    const updatedAt = new Date();

    const updRes = await db
      .update(transactionsTable)
      .set({
        status: newStatus,
        providerReference: payToken ?? tx.providerReference,
        metadata: {
          ...(tx.metadata as object ?? {}),
          enkapStatus:    rawStatus,
          ipnReceivedAt:  new Date().toISOString(),
        },
        updatedAt,
      })
      .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));

    // Only the request that actually claimed the PENDING→final transition may
    // credit/notify (prevents double-credit when ITNs race the polling routes)
    const claimed = Number((updRes as any).affectedRows ?? (updRes as any).rowCount ?? 0) > 0;
    if (!claimed) {
      res.status(200).json({ ok: true, note: "already_processed" });
      return;
    }

    dispatchWebhook(tx.userId, buildTxPayload({ ...tx, status: newStatus, updatedAt }), getNotificationUrl(tx.metadata));

    // Card deposits only; credit wallet on success
    await handleWalletAndNotify(tx, newStatus, isSuccess, isFailed, req.log);

    res.status(200).json({ ok: true, processed: newStatus });
  } catch (err) {
    req.log?.error({ err, reference }, "E-nkap IPN processing error");
    res.status(500).json({ ok: false, error: "processing_error" });
  }
}

// e-nkap ITN officiel : PUT <notificationUrl>/<merchantReference> body { status }
router.put("/enkap/:reference", async (req: Request, res: Response) => {
  const body = req.body as EnkapIpnBody;
  await handleEnkapNotification(req, res, String(req.params["reference"] ?? ""), body.status ?? "", body.payToken);
});
// Certains environnements envoient POST — accepté aussi
router.post("/enkap/:reference", async (req: Request, res: Response) => {
  const body = req.body as EnkapIpnBody;
  await handleEnkapNotification(req, res, String(req.params["reference"] ?? ""), body.status ?? "", body.payToken);
});
// Compatibilité : ancien format POST /enkap avec référence dans le corps
router.post("/enkap", async (req: Request, res: Response) => {
  const body = req.body as EnkapIpnBody;
  await handleEnkapNotification(req, res, body.trid ?? body.orderRef, body.status ?? "", body.payToken);
});

// ─── Shared wallet/notification logic ────────────────────────────────────────

async function handleWalletAndNotify(
  tx: typeof transactionsTable.$inferSelect,
  newStatus: string,
  isSuccess: boolean,
  isFailed: boolean,
  log: any,
): Promise<void> {
  const meta = tx.metadata as Record<string, any> | null;

  if (isSuccess) {
    if (tx.type === "DEPOSIT" || tx.type === "CARD_DEPOSIT") {
      const wallet = await getOrCreateWallet(tx.userId, tx.currency, tx.country);

      if (wallet) {
        const creditAmount = parseFloat(tx.netAmount);
        const newBalance   = parseFloat(wallet.balance) + creditAmount;
        await db
          .update(walletsTable)
          .set({ balance: newBalance.toFixed(2), updatedAt: new Date() })
          .where(eq(walletsTable.id, wallet.id));
        log?.info({ txId: tx.id, creditAmount, currency: tx.currency }, "IPN DEPOSIT SUCCESS - wallet credited");
      }

      const isYookLink = !!meta?.paymentLinkId;
      const linkTitle  = meta?.paymentLinkTitle as string | undefined;
      await createNotification(
        tx.userId,
        isYookLink ? "PAYMENT_LINK" : "DEPOSIT",
        isYookLink ? "Paiement YookLink reçu ✓" : "Dépôt confirmé ✓",
        isYookLink
          ? `Vous avez reçu ${parseFloat(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} via le lien${linkTitle ? ` "${linkTitle}"` : ""}.`
          : `Votre dépôt de ${parseFloat(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} a bien été reçu.`,
        tx.id,
      );
      await createAdminNotification(
        "DEPOSIT",
        isYookLink ? "Paiement YookLink reçu" : "Dépôt confirmé",
        `Compte #${tx.userId} · ${parseFloat(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency}${tx.country ? ` · ${tx.country}` : ""}${linkTitle ? ` · ${linkTitle}` : ""} · réf ${tx.reference}.`,
        tx.id,
      );
    } else if (tx.type === "WITHDRAWAL") {
      log?.info({ txId: tx.id }, "IPN WITHDRAWAL SUCCESS - balance already reserved");
      await createNotification(
        tx.userId,
        "WITHDRAWAL",
        "Retrait confirmé ✓",
        `Votre retrait de ${parseFloat(tx.amount).toLocaleString("fr-FR")} ${tx.currency} a été effectué avec succès.`,
        tx.id,
      );
      await createAdminNotification(
        "WITHDRAWAL",
        "Retrait confirmé",
        `Compte #${tx.userId} · ${parseFloat(tx.amount).toLocaleString("fr-FR")} ${tx.currency} · réf ${tx.reference}.`,
        tx.id,
      );
    }
  } else if (isFailed) {
    if (tx.type === "WITHDRAWAL") {
      const wallet = await getOrCreateWallet(tx.userId, tx.currency, tx.country);

      if (wallet) {
        const refundAmount = parseFloat(tx.netAmount) + parseFloat(tx.fee);
        const newBalance   = parseFloat(wallet.balance) + refundAmount;
        await db
          .update(walletsTable)
          .set({ balance: newBalance.toFixed(2), updatedAt: new Date() })
          .where(eq(walletsTable.id, wallet.id));
        log?.info({ txId: tx.id, refundAmount, currency: tx.currency }, "IPN WITHDRAWAL FAILED - wallet refunded");
      }

      await createNotification(
        tx.userId,
        "WITHDRAWAL",
        "Retrait échoué",
        `Votre retrait de ${parseFloat(tx.amount).toLocaleString("fr-FR")} ${tx.currency} a échoué. Votre solde a été remboursé.`,
        tx.id,
      );
      await createAdminNotification(
        "WITHDRAWAL",
        "Échec de retrait",
        `Compte #${tx.userId} · ${parseFloat(tx.amount).toLocaleString("fr-FR")} ${tx.currency} · réf ${tx.reference}.`,
        tx.id,
      );
    } else if (tx.type === "DEPOSIT" || tx.type === "CARD_DEPOSIT") {
      await createNotification(
        tx.userId,
        "DEPOSIT",
        "Dépôt échoué",
        `Votre dépôt de ${parseFloat(tx.amount).toLocaleString("fr-FR")} ${tx.currency} n'a pas pu être traité.`,
        tx.id,
      );
      await createAdminNotification(
        "DEPOSIT",
        "Échec de dépôt",
        `Compte #${tx.userId} · ${parseFloat(tx.amount).toLocaleString("fr-FR")} ${tx.currency} · réf ${tx.reference}.`,
        tx.id,
      );
    }
  }
}

export default router;
