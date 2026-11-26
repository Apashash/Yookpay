import { and, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { transactionsTable } from "@workspace/db/schema";
import { createNotification } from "./notify";
import { settleProviderTransaction } from "./walletSettlement";
import { buildTxPayload, dispatchWebhook, getNotificationUrl } from "./webhookDispatch";
import {
  getPaydunyaChannel,
  getPaydunyaDisbursementStatus,
  getPaydunyaInvoiceStatus,
  paydunyaFinalStatus,
  submitPaydunyaDisbursement,
  verifyPaydunyaHash,
  type PaydunyaDisbursementStatus,
  type PaydunyaInvoiceStatus,
} from "./paydunya";

export type PaydunyaSettlementResult =
  | { state: "PENDING"; providerStatus: string }
  | { state: "SETTLED"; status: "SUCCESS" | "FAILED" }
  | { state: "ALREADY_PROCESSED" };

function getMetadata(tx: typeof transactionsTable.$inferSelect): Record<string, unknown> {
  return (tx.metadata as Record<string, unknown> | null) ?? {};
}

function assertProviderHash(hash: unknown): void {
  if (!verifyPaydunyaHash(hash)) {
    throw new Error("PayDunya status response signature is invalid");
  }
}

function assertDepositDetails(
  tx: typeof transactionsTable.$inferSelect,
  response: PaydunyaInvoiceStatus,
  token: string,
): void {
  const invoice = response.invoice;
  const metadata = getMetadata(tx);
  const expectedAmount = Number(metadata["providerAmount"] ?? tx.amount);
  const receivedAmount = Number(invoice?.total_amount);
  const customData = response.custom_data;

  if (
    invoice?.token !== token ||
    !Number.isFinite(receivedAmount) ||
    Math.abs(receivedAmount - expectedAmount) > 0.01 ||
    customData?.["yookpayReference"] !== tx.reference ||
    Number(customData?.["yookpayTransactionId"]) !== tx.id
  ) {
    throw new Error("PayDunya invoice does not match the YookPay transaction");
  }
}

function assertWithdrawalDetails(
  tx: typeof transactionsTable.$inferSelect,
  response: PaydunyaDisbursementStatus,
): void {
  const metadata = getMetadata(tx);
  const expectedAmount = Number(metadata["providerAmount"] ?? tx.netAmount);
  const receivedAmount = Number(response.amount);
  const expectedMode = getPaydunyaChannel(tx.country ?? "", tx.operator ?? "", "WITHDRAWAL");

  if (
    !Number.isFinite(receivedAmount) ||
    Math.abs(receivedAmount - expectedAmount) > 0.01 ||
    (response.disburse_id != null && String(response.disburse_id) !== tx.reference) ||
    (response.withdraw_mode != null && response.withdraw_mode !== expectedMode)
  ) {
    throw new Error("PayDunya payout does not match the YookPay transaction");
  }
}

async function verifyWithdrawalStatus(
  tx: typeof transactionsTable.$inferSelect,
  token: string,
): Promise<PaydunyaDisbursementStatus> {
  let response = await getPaydunyaDisbursementStatus(token);
  assertProviderHash(response.hash);
  assertWithdrawalDetails(tx, response);

  // PayDunya documents that a token still in "created" must be submitted
  // again with the same token. Never create a second disbursement token here.
  if (String(response.status ?? "").toLowerCase() === "created") {
    await submitPaydunyaDisbursement({ disburseToken: token, reference: tx.reference });
    response = await getPaydunyaDisbursementStatus(token);
    assertProviderHash(response.hash);
    assertWithdrawalDetails(tx, response);
  }
  return response;
}

export async function reconcilePaydunyaTransaction(
  tx: typeof transactionsTable.$inferSelect,
): Promise<PaydunyaSettlementResult> {
  const metadata = getMetadata(tx);
  if (
    String(metadata["provider"] ?? "").toUpperCase() !== "PAYDUNYA" ||
    !["DEPOSIT", "WITHDRAWAL"].includes(tx.type)
  ) {
    throw new Error("Transaction is not a PayDunya deposit or withdrawal");
  }
  if (tx.status !== "PENDING") return { state: "ALREADY_PROCESSED" };

  const token = typeof tx.providerReference === "string"
    ? tx.providerReference
    : typeof metadata["paydunyaToken"] === "string"
      ? metadata["paydunyaToken"]
      : "";
  if (!token) throw new Error("PayDunya transaction has no provider token");

  let providerStatus: string;
  let finalStatus: "SUCCESS" | "FAILED" | null;

  if (tx.type === "DEPOSIT") {
    const response = await getPaydunyaInvoiceStatus(token);
    assertProviderHash(response.hash);
    assertDepositDetails(tx, response, token);
    providerStatus = String(response.status ?? "unknown").toLowerCase();
    finalStatus = paydunyaFinalStatus(response.status);
  } else {
    const response = await verifyWithdrawalStatus(tx, token);
    providerStatus = String(response.status ?? "unknown").toLowerCase();
    finalStatus = paydunyaFinalStatus(response.status);
  }

  const syncedAt = new Date();
  const syncedMetadata: Record<string, unknown> = {
    ...metadata,
    paydunyaStatus: providerStatus,
    paydunyaStatusSyncedAt: syncedAt.toISOString(),
  };

  if (!finalStatus) {
    await db.update(transactionsTable).set({
      metadata: syncedMetadata,
      updatedAt: syncedAt,
    }).where(and(
      eq(transactionsTable.id, tx.id),
      eq(transactionsTable.status, "PENDING"),
    ));
    return { state: "PENDING", providerStatus };
  }

  const settled = await settleProviderTransaction(tx.id, finalStatus);
  if (!settled) return { state: "ALREADY_PROCESSED" };

  const settledAt = new Date();
  await db.update(transactionsTable).set({
    metadata: {
      ...syncedMetadata,
      paydunyaFinalStatus: finalStatus,
      paydunyaSettledAt: settledAt.toISOString(),
    },
    updatedAt: settledAt,
  }).where(eq(transactionsTable.id, tx.id));

  dispatchWebhook(
    tx.userId,
    buildTxPayload({ ...tx, status: finalStatus, updatedAt: settledAt }),
    getNotificationUrl(syncedMetadata),
  );

  const amount = Number(tx.netAmount).toLocaleString("fr-FR");
  if (tx.type === "DEPOSIT") {
    const isYookLink = Boolean(syncedMetadata["paymentLinkId"]);
    await createNotification(
      tx.userId,
      isYookLink ? "PAYMENT_LINK" : "DEPOSIT",
      finalStatus === "SUCCESS"
        ? isYookLink ? "Paiement YookLink confirmé ✓" : "Dépôt confirmé ✓"
        : isYookLink ? "Paiement YookLink échoué" : "Dépôt échoué",
      finalStatus === "SUCCESS"
        ? isYookLink
          ? `Votre paiement YookLink de ${amount} ${tx.currency} a bien été reçu.`
          : `Votre dépôt de ${amount} ${tx.currency} a bien été reçu.`
        : `Votre ${isYookLink ? "paiement YookLink" : "dépôt"} de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} n’a pas pu être traité.`,
      tx.id,
    );
  } else {
    await createNotification(
      tx.userId,
      "WITHDRAWAL",
      finalStatus === "SUCCESS" ? "Retrait confirmé ✓" : "Retrait échoué",
      finalStatus === "SUCCESS"
        ? `Votre retrait de ${amount} ${tx.currency} a été effectué avec succès.`
        : `Votre retrait de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} a échoué. Le montant réservé a été recrédité.`,
      tx.id,
    );
  }

  return { state: "SETTLED", status: finalStatus };
}

export async function markPaydunyaTransactionFailed(
  tx: typeof transactionsTable.$inferSelect,
  failureCode?: string,
): Promise<boolean> {
  const settled = await settleProviderTransaction(tx.id, "FAILED");
  if (!settled) return false;
  const settledAt = new Date();
  const metadata = getMetadata(tx);
  const updatedMetadata: Record<string, unknown> = {
    ...metadata,
    ...(failureCode ? { paydunyaFailureCode: failureCode } : {}),
    paydunyaFinalStatus: "FAILED",
    paydunyaSettledAt: settledAt.toISOString(),
  };
  await db.update(transactionsTable).set({
    metadata: updatedMetadata,
    updatedAt: settledAt,
  }).where(eq(transactionsTable.id, tx.id));
  dispatchWebhook(
    tx.userId,
    buildTxPayload({ ...tx, status: "FAILED", updatedAt: settledAt }),
    getNotificationUrl(updatedMetadata),
  );
  if (tx.type === "WITHDRAWAL") {
    await createNotification(
      tx.userId,
      "WITHDRAWAL",
      "Retrait échoué",
      `Votre retrait de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} a échoué. Le montant réservé a été recrédité.`,
      tx.id,
    );
  } else {
    const isYookLink = Boolean(updatedMetadata["paymentLinkId"]);
    await createNotification(
      tx.userId,
      isYookLink ? "PAYMENT_LINK" : "DEPOSIT",
      isYookLink ? "Paiement YookLink échoué" : "Dépôt échoué",
      `Votre ${isYookLink ? "paiement YookLink" : "dépôt"} de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} n’a pas pu être traité.`,
      tx.id,
    );
  }
  return true;
}
