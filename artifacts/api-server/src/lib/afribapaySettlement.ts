import { db } from "@workspace/db";
import { transactionsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { createAdminNotification, createNotification } from "./notify";
import { settleProviderTransaction } from "./walletSettlement";
import { buildTxPayload, dispatchWebhook, getNotificationUrl } from "./webhookDispatch";
import { getProviderPayoutRequestReference } from "./payoutRetryState";
import type { AfribapayTransaction } from "./afribapay";

type TransactionRecord = typeof transactionsTable.$inferSelect;

function amountMatches(actual: unknown, expected: unknown): boolean {
  const actualAmount = Number(actual);
  const expectedAmount = Number(expected);
  return Number.isFinite(actualAmount) &&
    Number.isFinite(expectedAmount) &&
    Math.abs(actualAmount - expectedAmount) < 0.01;
}

export async function settleAfribapayResult(
  tx: TransactionRecord,
  result: AfribapayTransaction,
  options: { requireCallbackFields?: boolean } = {},
): Promise<{ status: AfribapayTransaction["status"]; settled: boolean }> {
  const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
  const provider = String(metadata.provider ?? "").toUpperCase();
  const requestReference = getProviderPayoutRequestReference(metadata, tx.reference);
  const orderId = String(metadata.afribapayOrderId ?? requestReference);
  const expectedAmount = metadata.providerAmount;
  const expectedOperator = String(metadata.afribapayOperatorCode ?? "").toLowerCase();

  if (
    provider !== "AFRIBAPAY" ||
    !orderId ||
    orderId !== requestReference ||
    (result.order_id && result.order_id !== orderId)
  ) {
    throw new Error("Afribapay order does not match the YookPay transaction.");
  }

  if (options.requireCallbackFields) {
    if (
      !result.transaction_id ||
      !result.order_id ||
      !result.country ||
      !result.currency ||
      !result.operator ||
      result.original_amount === undefined
    ) {
      throw new Error("Afribapay callback is missing required transaction fields.");
    }
  }

  if (result.country && result.country.toUpperCase() !== String(tx.country ?? "").toUpperCase()) {
    throw new Error("Afribapay callback country does not match the YookPay transaction.");
  }
  if (result.currency && result.currency.toUpperCase() !== String(tx.currency ?? "").toUpperCase()) {
    throw new Error("Afribapay callback currency does not match the YookPay transaction.");
  }
  if (result.operator && expectedOperator && result.operator.toLowerCase() !== expectedOperator) {
    throw new Error("Afribapay callback operator does not match the YookPay transaction.");
  }
  if (
    result.original_amount !== undefined &&
    !amountMatches(result.original_amount, expectedAmount)
  ) {
    throw new Error("Afribapay callback amount does not match the YookPay transaction.");
  }
  if (result.reference_id && result.reference_id !== requestReference) {
    throw new Error("Afribapay callback reference does not match the YookPay transaction.");
  }
  if (
    tx.providerReference &&
    result.transaction_id &&
    tx.providerReference !== result.transaction_id
  ) {
    throw new Error("Afribapay transaction ID changed for the same order.");
  }

  const nextMetadata = {
    ...metadata,
    afribapayStatus: result.status,
    ...(typeof metadata.providerActiveRetryReference === "string" && result.status === "PENDING"
      ? { providerRetryState: "PENDING" }
      : {}),
    ...(result.transaction_id ? { providerRetryProviderReference: result.transaction_id } : {}),
    ...(result.transaction_id ? { afribapayTransactionId: result.transaction_id } : {}),
    afribapayLastVerifiedAt: new Date().toISOString(),
  };
  if (tx.status !== "PENDING") {
    return { status: result.status, settled: tx.status === result.status };
  }

  await db.update(transactionsTable)
    .set({
      ...(result.transaction_id ? { providerReference: result.transaction_id } : {}),
      metadata: nextMetadata,
      updatedAt: new Date(),
    })
    .where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));

  if (result.status === "PENDING") {
    return { status: "PENDING", settled: false };
  }

  const settled = await settleProviderTransaction(tx.id, result.status);
  if (!settled) return { status: result.status, settled: false };

  const [updated] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, tx.id))
    .limit(1);
  const finalTx = updated ?? { ...tx, status: result.status, metadata: nextMetadata, updatedAt: new Date() };

  dispatchWebhook(
    tx.userId,
    buildTxPayload(finalTx),
    getNotificationUrl(nextMetadata),
  );

  if (result.status === "SUCCESS") {
    const isPaymentLink = Boolean(metadata.paymentLinkId);
    const title = tx.type === "WITHDRAWAL"
      ? "Retrait confirmé ✓"
      : isPaymentLink
      ? "Paiement YookLink reçu ✓"
      : "Dépôt confirmé ✓";
    const message = tx.type === "WITHDRAWAL"
      ? `Votre retrait de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} a été effectué avec succès.`
      : isPaymentLink
      ? `Vous avez reçu ${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} via le lien${metadata.paymentLinkTitle ? ` « ${String(metadata.paymentLinkTitle)} »` : ""}.`
      : `Votre dépôt de ${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} a bien été reçu.`;
    await createNotification(
      tx.userId,
      isPaymentLink ? "PAYMENT_LINK" : tx.type === "WITHDRAWAL" ? "WITHDRAWAL" : "DEPOSIT",
      title,
      message,
      tx.id,
    );
    if (isPaymentLink) {
      await createAdminNotification(
        "DEPOSIT",
        "Paiement YookLink reçu",
        `Compte #${tx.userId} · ${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency}${metadata.paymentLinkTitle ? ` · ${String(metadata.paymentLinkTitle)}` : ""}.`,
        tx.id,
      );
    }
  } else if (tx.type === "WITHDRAWAL") {
    await createNotification(
      tx.userId,
      "WITHDRAWAL",
      "Retrait échoué",
      `Votre retrait de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} a échoué. Votre solde a été remboursé.`,
      tx.id,
    );
  } else {
    await createNotification(
      tx.userId,
      "DEPOSIT",
      "Dépôt échoué",
      `Votre dépôt de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} n'a pas pu être traité.`,
      tx.id,
    );
  }

  return { status: result.status, settled: true };
}
