import { and, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { transactionsTable } from "@workspace/db/schema";
import { createNotification } from "./notify";
import { settleProviderTransaction } from "./walletSettlement";
import { buildTxPayload, dispatchWebhook, getNotificationUrl } from "./webhookDispatch";
import {
  checkMeSombTransactions,
  getMeSombService,
  meSombFinalStatus,
  type MeSombTransaction,
} from "./mesomb";
import { getMeSombSettlementAmount } from "./mesombSettlementAmount";
import { MeSombSettlementError } from "./mesombSettlementErrors";
import { getProviderPayoutRequestReference } from "./payoutRetryState";

export type MeSombSettlementResult =
  | { state: "PENDING"; providerStatus: string }
  | { state: "SETTLED"; status: "SUCCESS" | "FAILED" }
  | { state: "ALREADY_PROCESSED" };

function getMetadata(tx: typeof transactionsTable.$inferSelect): Record<string, unknown> {
  return (tx.metadata as Record<string, unknown> | null) ?? {};
}

function expectedProviderType(tx: typeof transactionsTable.$inferSelect): string {
  return tx.type === "DEPOSIT" ? "COLLECT" : "DEPOSIT";
}

function assertTransactionMatches(
  tx: typeof transactionsTable.$inferSelect,
  providerTransaction: MeSombTransaction,
): void {
  const metadata = getMetadata(tx);
  const expectedAmount = Number(
    metadata.providerAmount ?? (tx.type === "DEPOSIT" ? tx.amount : tx.netAmount),
  );
  const providerAmount = Number(providerTransaction.amount);
  const received = getMeSombSettlementAmount(tx.type as "DEPOSIT" | "WITHDRAWAL", providerTransaction);
  const receivedFees = providerTransaction.fees == null ? null : Number(providerTransaction.fees);
  const receivedTransactionAmount = providerTransaction.trxamount == null
    ? null
    : Number(providerTransaction.trxamount);
  const expectedService = getMeSombService(tx.country ?? "", tx.operator ?? "");
  const reference = String(providerTransaction.reference ?? "");
  const type = String(providerTransaction.type ?? "").toUpperCase();

  if (reference !== getProviderPayoutRequestReference(metadata, tx.reference)) {
    throw new MeSombSettlementError("reference_mismatch");
  }
  if (
    !Number.isFinite(received.amount) ||
    !Number.isFinite(expectedAmount) ||
    Math.abs(received.amount - expectedAmount) > 0.01
  ) {
    throw new MeSombSettlementError("amount_mismatch", {
      expectedAmount,
      comparedAmount: received.amount,
      comparisonField: received.field,
      amount: providerAmount,
      fees: receivedFees,
      trxamount: receivedTransactionAmount,
    });
  }
  if (
    providerTransaction.currency &&
    providerTransaction.currency.toUpperCase() !== tx.currency.toUpperCase()
  ) {
    throw new MeSombSettlementError("currency_mismatch");
  }
  if (
    providerTransaction.country &&
    providerTransaction.country.toUpperCase() !== String(tx.country ?? "").toUpperCase()
  ) {
    throw new MeSombSettlementError("country_mismatch");
  }
  if (
    providerTransaction.service &&
    providerTransaction.service.toUpperCase() !== expectedService
  ) {
    throw new MeSombSettlementError("service_mismatch");
  }
  if (type && type !== expectedProviderType(tx) && type !== "PAYMENT") {
    throw new MeSombSettlementError("transaction_type_mismatch");
  }

  const providerReference = providerTransaction.pk;
  if (
    providerReference &&
    tx.providerReference &&
    tx.providerReference !== providerReference
  ) {
    throw new MeSombSettlementError("provider_reference_mismatch");
  }
}

export async function settleMeSombTransaction(
  tx: typeof transactionsTable.$inferSelect,
  providerTransaction: MeSombTransaction,
  eventId?: string,
): Promise<MeSombSettlementResult> {
  const metadata = getMetadata(tx);
  if (
    String(metadata.provider ?? "").toUpperCase() !== "MESOMB" ||
    !["DEPOSIT", "WITHDRAWAL"].includes(tx.type)
  ) {
    throw new MeSombSettlementError("not_mesomb_transaction");
  }
  if (tx.status !== "PENDING") return { state: "ALREADY_PROCESSED" };

  assertTransactionMatches(tx, providerTransaction);
  const providerStatus = String(providerTransaction.status ?? "unknown").toUpperCase();
  const finalStatus = meSombFinalStatus(providerStatus);
  const syncedAt = new Date();
  const syncedMetadata: Record<string, unknown> = {
    ...metadata,
    ...(typeof metadata.providerActiveRetryReference === "string"
      ? { providerRetryState: finalStatus ?? "PENDING" }
      : {}),
    ...(providerTransaction.pk ? { providerRetryProviderReference: providerTransaction.pk } : {}),
    mesombStatus: providerStatus,
    mesombStatusSyncedAt: syncedAt.toISOString(),
    ...(eventId ? { mesombLastWebhookEventId: eventId } : {}),
  };

  if (!finalStatus) {
    await db.update(transactionsTable).set({
      providerReference: providerTransaction.pk ?? tx.providerReference,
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
  const [settledTx] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, tx.id))
    .limit(1);
  const settledMetadata = {
    ...getMetadata(settledTx ?? tx),
    mesombStatus: providerStatus,
    mesombStatusSyncedAt: syncedAt.toISOString(),
    ...(eventId ? { mesombLastWebhookEventId: eventId } : {}),
    mesombFinalStatus: finalStatus,
    mesombSettledAt: settledAt.toISOString(),
  };
  await db.update(transactionsTable).set({
    providerReference: providerTransaction.pk ?? tx.providerReference,
    metadata: settledMetadata,
    updatedAt: settledAt,
  }).where(eq(transactionsTable.id, tx.id));

  dispatchWebhook(
    tx.userId,
    buildTxPayload({ ...tx, status: finalStatus, updatedAt: settledAt }),
    getNotificationUrl(settledMetadata),
  );

  const amount = Number(tx.netAmount).toLocaleString("fr-FR");
  if (tx.type === "DEPOSIT") {
    const isPaymentLink = Boolean(metadata.paymentLinkId);
    const linkTitle = typeof metadata.paymentLinkTitle === "string"
      ? metadata.paymentLinkTitle
      : "";
    await createNotification(
      tx.userId,
      isPaymentLink ? "PAYMENT_LINK" : "DEPOSIT",
      finalStatus === "SUCCESS"
        ? isPaymentLink ? "Paiement YookLink confirmé ✓" : "Dépôt confirmé ✓"
        : isPaymentLink ? "Paiement YookLink échoué" : "Dépôt échoué",
      finalStatus === "SUCCESS"
        ? isPaymentLink
          ? `Votre paiement YookLink de ${amount} ${tx.currency} a bien été reçu${linkTitle ? ` via « ${linkTitle} »` : ""}.`
          : `Votre dépôt de ${amount} ${tx.currency} a bien été reçu.`
        : `Votre ${isPaymentLink ? "paiement YookLink" : "dépôt"} de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} n’a pas pu être traité.`,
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

export async function reconcileMeSombTransaction(
  tx: typeof transactionsTable.$inferSelect,
): Promise<MeSombSettlementResult> {
  const metadata = getMetadata(tx);
  if (
    String(metadata.provider ?? "").toUpperCase() !== "MESOMB" ||
    !["DEPOSIT", "WITHDRAWAL"].includes(tx.type)
  ) {
    throw new Error("La transaction n’est pas un dépôt ou retrait MeSomb.");
  }
  if (tx.status !== "PENDING") return { state: "ALREADY_PROCESSED" };

  const transactions = await checkMeSombTransactions(
    getProviderPayoutRequestReference(getMetadata(tx), tx.reference),
  );
  const providerTransaction = transactions.find((item) =>
    String(item.reference ?? "") === tx.reference,
  );
  if (!providerTransaction) {
    const syncedAt = new Date();
    await db.update(transactionsTable).set({
      metadata: {
        ...metadata,
        mesombStatus: "NOT_FOUND",
        mesombStatusSyncedAt: syncedAt.toISOString(),
      },
      updatedAt: syncedAt,
    }).where(and(
      eq(transactionsTable.id, tx.id),
      eq(transactionsTable.status, "PENDING"),
    ));
    return { state: "PENDING", providerStatus: "NOT_FOUND" };
  }
  return settleMeSombTransaction(tx, providerTransaction);
}
