import { and, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { transactionsTable, usersTable } from "@workspace/db/schema";
import { createNotification } from "./notify";
import { settleProviderTransaction } from "./walletSettlement";
import { getProviderPayoutRequestReference } from "./payoutRetryState";
import { buildTxPayload, dispatchWebhook, getNotificationUrl } from "./webhookDispatch";
import {
  createPaydunyaInvoiceToken,
  getPaydunyaChannel,
  getPaydunyaDisbursementStatus,
  getPaydunyaInvoiceStatus,
  initiatePaydunyaSoftPay,
  paydunyaFinalStatus,
  submitPaydunyaDisbursement,
  verifyPaydunyaHash,
  PaydunyaApiError,
  type PaydunyaSoftPayResult,
  type PaydunyaDisbursementStatus,
  type PaydunyaInvoiceStatus,
} from "./paydunya";

export type PaydunyaSettlementResult =
  | { state: "PENDING"; providerStatus: string }
  | { state: "SETTLED"; status: "SUCCESS" | "FAILED" }
  | { state: "ALREADY_PROCESSED" };

export type PaydunyaPayinStartResult = {
  state: "PENDING" | "SETTLED";
  status?: "SUCCESS" | "FAILED";
  providerToken: string;
  message: string;
  actionLinks: PaydunyaSoftPayResult["actionLinks"];
  qrCodeDataUrl?: string;
};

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
    (response.disburse_id != null &&
      String(response.disburse_id) !== getProviderPayoutRequestReference(getMetadata(tx), tx.reference)) ||
    (response.withdraw_mode != null && response.withdraw_mode !== expectedMode)
  ) {
    throw new Error("PayDunya payout does not match the YookPay transaction");
  }
}

async function verifyWithdrawalStatus(
  tx: typeof transactionsTable.$inferSelect,
  token: string,
): Promise<PaydunyaDisbursementStatus> {
  const metadata = getMetadata(tx);
  let response = await getPaydunyaDisbursementStatus(token);
  assertProviderHash(response.hash);
  assertWithdrawalDetails(tx, response);

  // PayDunya documents that a token still in "created" must be submitted
  // again with the same token. Never create a second disbursement token here.
  if (String(response.status ?? "").toLowerCase() === "created") {
    await submitPaydunyaDisbursement({
      disburseToken: token,
      reference: getProviderPayoutRequestReference(metadata, tx.reference),
    });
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
    ...(typeof metadata.providerActiveRetryReference === "string"
      ? { providerRetryState: finalStatus ?? "PENDING" }
      : {}),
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
  const [settledTx] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, tx.id))
    .limit(1);
  const settledMetadata = {
    ...getMetadata(settledTx ?? tx),
    paydunyaStatus: providerStatus,
    paydunyaStatusSyncedAt: syncedAt.toISOString(),
    paydunyaFinalStatus: finalStatus,
    paydunyaSettledAt: settledAt.toISOString(),
  };
  await db.update(transactionsTable).set({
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

export async function startPaydunyaDeposit(
  tx: typeof transactionsTable.$inferSelect,
  input: { otp?: string; customer?: { name?: string | null; email?: string | null } },
): Promise<PaydunyaPayinStartResult> {
  const metadata = getMetadata(tx);
  const amount = Number(metadata["providerAmount"] ?? tx.amount);
  const account = (await db.select({ name: usersTable.name, email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.id, tx.userId))
    .limit(1))[0];
  const customerName = input.customer?.name?.trim() || account?.name?.trim() || "Client YookPay";
  const customerEmail = input.customer?.email?.trim() || account?.email?.trim() || "payments@yookpay.com";

  let providerToken: string;
  try {
    ({ token: providerToken } = await createPaydunyaInvoiceToken({
      amount,
      description: `Dépôt YookPay ${tx.reference}`,
      reference: tx.reference,
      transactionId: tx.id,
      customer: { name: customerName, email: customerEmail, phone: tx.phone },
    }));
  } catch (error) {
    await markPaydunyaTransactionFailed(
      tx,
      error instanceof PaydunyaApiError ? error.responseCode ?? error.name : "INVOICE_REQUEST_FAILED",
    );
    throw error;
  }

  const tokenMetadata: Record<string, unknown> = {
    ...metadata,
    paydunyaToken: providerToken,
    paydunyaStatus: "created",
  };
  await db.update(transactionsTable).set({
    providerReference: providerToken,
    metadata: tokenMetadata,
    updatedAt: new Date(),
  }).where(and(
    eq(transactionsTable.id, tx.id),
    eq(transactionsTable.status, "PENDING"),
  ));
  const [saved] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, tx.id))
    .limit(1);
  if (!saved || saved.status !== "PENDING" || saved.providerReference !== providerToken) {
    return {
      state: saved?.status === "SUCCESS" || saved?.status === "FAILED" ? "SETTLED" : "PENDING",
      ...(saved?.status === "SUCCESS" || saved?.status === "FAILED" ? { status: saved.status } : {}),
      providerToken,
      message: "La transaction est déjà en cours de traitement. Vérifiez son statut avant de recommencer.",
      actionLinks: [],
    };
  }
  const txWithToken = { ...tx, providerReference: providerToken, metadata: tokenMetadata };

  let softPayResult: PaydunyaSoftPayResult;
  try {
    softPayResult = await initiatePaydunyaSoftPay({
      country: tx.country ?? "",
      operator: tx.operator ?? "",
      token: providerToken,
      phone: tx.phone ?? "",
      name: customerName,
      email: customerEmail,
      otp: input.otp,
    });
  } catch (error) {
    let currentSettlement: PaydunyaSettlementResult | null = null;
    try {
      currentSettlement = await reconcilePaydunyaTransaction(txWithToken);
    } catch {
      currentSettlement = null;
    }
    if (currentSettlement?.state === "SETTLED") {
      return {
        state: "SETTLED",
        status: currentSettlement.status,
        providerToken,
        message: currentSettlement.status === "SUCCESS" ? "Paiement confirmé." : "Le paiement a été refusé.",
        actionLinks: [],
      };
    }
    if (error instanceof PaydunyaApiError && error.status !== undefined && error.status < 500) {
      await markPaydunyaTransactionFailed(txWithToken, error.responseCode ?? "SOFTPAY_FAILED");
      throw error;
    }
    return {
      state: "PENDING",
      providerToken,
      message: "Demande envoyée. Nous vérifions la confirmation du paiement.",
      actionLinks: [],
    };
  }

  const startedAt = new Date();
  const startedMetadata: Record<string, unknown> = {
    ...tokenMetadata,
    paydunyaSoftPayMessage: softPayResult.message,
    paydunyaSoftPayStartedAt: startedAt.toISOString(),
  };
  await db.update(transactionsTable).set({
    metadata: startedMetadata,
    updatedAt: startedAt,
  }).where(and(
    eq(transactionsTable.id, tx.id),
    eq(transactionsTable.status, "PENDING"),
  ));

  let settlement: PaydunyaSettlementResult | null = null;
  try {
    settlement = await reconcilePaydunyaTransaction({
      ...txWithToken,
      metadata: startedMetadata,
    });
  } catch {
    settlement = null;
  }

  return {
    state: settlement?.state === "SETTLED" ? "SETTLED" : "PENDING",
    ...(settlement?.state === "SETTLED" ? { status: settlement.status } : {}),
    providerToken,
    message: softPayResult.message,
    actionLinks: softPayResult.actionLinks,
    ...(softPayResult.qrCodeDataUrl ? { qrCodeDataUrl: softPayResult.qrCodeDataUrl } : {}),
  };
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
