import { db } from "@workspace/db";
import { transactionsTable, walletsTable } from "@workspace/db/schema";
import { and, eq } from "drizzle-orm";
import { dispatchWebhook, buildTxPayload, getNotificationUrl } from "./webhookDispatch";
import { getOrCreateWallet } from "./wallets";

type FinalTransactionStatus = "SUCCESS" | "FAILED";

export type IziPayDepositAmounts = {
  amount: string;
  fee: string;
  netAmount: string;
};

function metadataRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

/**
 * Finalizes an IziChange-backed transaction once. The row lock and PENDING
 * guard ensure that repeated webhooks and status polls cannot credit or refund
 * the same wallet twice.
 */
export async function finalizeIziPayTransaction(
  transactionId: number,
  status: FinalTransactionStatus,
  metadataPatch: Record<string, unknown>,
  depositAmounts?: IziPayDepositAmounts,
): Promise<boolean> {
  const [before] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, transactionId))
    .limit(1);
  if (!before || before.status !== "PENDING") return false;

  if (
    (status === "SUCCESS" && (before.type === "DEPOSIT" || before.type === "CARD_DEPOSIT")) ||
    (status === "FAILED" && before.type === "WITHDRAWAL")
  ) {
    await getOrCreateWallet(before.userId, before.currency, before.country);
  }

  const settled = await db.transaction(async (txdb) => {
    const [tx] = await txdb.select().from(transactionsTable)
      .where(eq(transactionsTable.id, transactionId))
      .for("update")
      .limit(1);
    if (!tx || tx.status !== "PENDING") return null;

    const now = new Date();
    const metadata = {
      ...metadataRecord(tx.metadata),
      ...metadataPatch,
      settledAt: now.toISOString(),
    };

    if (status === "SUCCESS" && (tx.type === "DEPOSIT" || tx.type === "CARD_DEPOSIT")) {
      const [wallet] = await txdb.select().from(walletsTable).where(and(
        eq(walletsTable.userId, tx.userId),
        eq(walletsTable.currency, tx.currency),
        eq(walletsTable.country, tx.currency === "USDT" ? "ZZ" : (tx.country ?? "")),
      )).for("update").limit(1);
      if (!wallet) throw new Error("Wallet not found while finalizing IziChange deposit");
      const credit = Number(depositAmounts?.netAmount ?? tx.netAmount);
      await txdb.update(walletsTable).set({
        balance: (Number(wallet.balance) + credit).toFixed(2),
        updatedAt: now,
      }).where(eq(walletsTable.id, wallet.id));
    } else if (status === "FAILED" && tx.type === "WITHDRAWAL") {
      const [wallet] = await txdb.select().from(walletsTable).where(and(
        eq(walletsTable.userId, tx.userId),
        eq(walletsTable.currency, tx.currency),
        eq(walletsTable.country, tx.currency === "USDT" ? "ZZ" : (tx.country ?? "")),
      )).for("update").limit(1);
      if (!wallet) throw new Error("Wallet not found while refunding IziChange withdrawal");
      await txdb.update(walletsTable).set({
        balance: (Number(wallet.balance) + Number(tx.amount)).toFixed(2),
        updatedAt: now,
      }).where(eq(walletsTable.id, wallet.id));
    }

    await txdb.update(transactionsTable).set({
      status,
      metadata,
      ...(depositAmounts && tx.type === "DEPOSIT" ? {
        amount: depositAmounts.amount,
        fee: depositAmounts.fee,
        netAmount: depositAmounts.netAmount,
      } : {}),
      updatedAt: now,
    }).where(eq(transactionsTable.id, transactionId));

    return {
      ...tx,
      status,
      metadata,
      ...(depositAmounts && tx.type === "DEPOSIT" ? depositAmounts : {}),
      updatedAt: now,
    };
  });

  if (!settled) return false;
  void dispatchWebhook(
    settled.userId,
    buildTxPayload(settled),
    getNotificationUrl(settled.metadata),
  );
  return true;
}

export async function updatePendingIziPayMetadata(
  transactionId: number,
  metadataPatch: Record<string, unknown>,
): Promise<void> {
  const [tx] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, transactionId))
    .limit(1);
  if (!tx || tx.status !== "PENDING") return;
  await db.update(transactionsTable).set({
    metadata: { ...metadataRecord(tx.metadata), ...metadataPatch },
    updatedAt: new Date(),
  }).where(and(
    eq(transactionsTable.id, transactionId),
    eq(transactionsTable.status, "PENDING"),
  ));
}
