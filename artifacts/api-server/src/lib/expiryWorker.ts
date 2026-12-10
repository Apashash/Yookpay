import { db } from "@workspace/db";
import { transactionsTable } from "@workspace/db/schema";
import { and, eq, lt, or, isNull, ne } from "drizzle-orm";
import { logger } from "./logger";
import { dispatchWebhook, buildTxPayload, getNotificationUrl } from "./webhookDispatch";
import { getDepositStatus, getPayoutStatus, pawaFinalStatus, pawaResultStatus } from "./pawapay";
import { settleProviderTransaction } from "./walletSettlement";
import { accountPePayoutFinalStatus, AccountPeError, getAccountPePayoutStatus } from "./accountpe";
import { reconcilePaydunyaTransaction } from "./paydunyaSettlement";
import { reconcileMeSombTransaction } from "./mesombSettlement";
import {
  afribapayStatusLookupFailureMetadata,
  AfribapayApiError,
  getAfribapayTransactionStatus,
  isAfribapayStatusLookupNotFound,
} from "./afribapay";
import { settleAfribapayResult } from "./afribapaySettlement";

const EXPIRY_MINUTES = 8;
const WORKER_INTERVAL_MS = 30_000; // check every 30 seconds

async function reconcileAccountPePayout(tx: typeof transactionsTable.$inferSelect): Promise<void> {
  const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
  const lastSyncedAt = Date.parse(String(metadata.accountPePayoutStatusSyncedAt ?? ""));
  if (Number.isFinite(lastSyncedAt) && Date.now() - lastSyncedAt < 60_000) return;

  try {
    const providerResult = await getAccountPePayoutStatus(tx.reference);
    const providerStatus = String(providerResult.data?.status ?? "").toUpperCase();
    const verifiedStatus = accountPePayoutFinalStatus(providerResult);
    const syncedAt = new Date();
    const syncedMetadata = {
      ...metadata,
      accountPePayoutStatus: providerStatus,
      accountPePayoutStatusSyncedAt: syncedAt.toISOString(),
    };
    if (!verifiedStatus) {
      await db.update(transactionsTable).set({
        metadata: syncedMetadata,
        updatedAt: syncedAt,
      }).where(and(
        eq(transactionsTable.id, tx.id),
        eq(transactionsTable.status, "PENDING"),
      ));
      logger.info({ txId: tx.id, providerStatus }, "Expiry worker: AccountPe payout is still non-final");
      return;
    }
    const settled = await settleProviderTransaction(tx.id, verifiedStatus);
    if (!settled) return;
    const settledAt = new Date();
    await db.update(transactionsTable).set({
      metadata: syncedMetadata,
      updatedAt: settledAt,
    }).where(eq(transactionsTable.id, tx.id));
    dispatchWebhook(
      tx.userId,
      buildTxPayload({ ...tx, status: verifiedStatus, updatedAt: settledAt }),
      getNotificationUrl(syncedMetadata),
    );
  } catch (providerErr) {
    if (providerErr instanceof AccountPeError && providerErr.status === 404) {
      const settled = await settleProviderTransaction(tx.id, "FAILED");
      if (settled) {
        dispatchWebhook(
          tx.userId,
          buildTxPayload({ ...tx, status: "FAILED", updatedAt: new Date() }),
          getNotificationUrl(tx.metadata),
        );
      }
      logger.warn({ txId: tx.id }, "Expiry worker: AccountPe payout was not found; wallet reservation released");
    } else {
      logger.warn(
        { providerErr, txId: tx.id },
        "Expiry worker: AccountPe payout verification unavailable; keeping transaction pending",
      );
    }
  }
}

async function reconcileAfribapayTransaction(tx: typeof transactionsTable.$inferSelect): Promise<void> {
  const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
  if (isAfribapayStatusLookupNotFound(metadata)) {
    logger.warn(
      { txId: tx.id },
      "Expiry worker: Afribapay payout was not found; keeping pending without another status lookup",
    );
    return;
  }
  const lastCheckedAt = Date.parse(String(
    metadata.afribapayStatusCheckAttemptedAt ?? metadata.afribapayLastVerifiedAt ?? "",
  ));
  if (Number.isFinite(lastCheckedAt) && Date.now() - lastCheckedAt < 60_000) return;

  const attemptedAt = new Date();
  const attemptedMetadata = {
    ...metadata,
    afribapayStatusCheckAttemptedAt: attemptedAt.toISOString(),
  };
  await db.update(transactionsTable).set({
    metadata: attemptedMetadata,
    updatedAt: attemptedAt,
  }).where(and(
    eq(transactionsTable.id, tx.id),
    eq(transactionsTable.status, "PENDING"),
  ));

  try {
    const orderId = String(metadata.afribapayOrderId ?? tx.reference);
    const result = await getAfribapayTransactionStatus({ orderId });
    const reconciliation = await settleAfribapayResult(
      { ...tx, metadata: attemptedMetadata, updatedAt: attemptedAt },
      result,
    );
    logger.info(
      { txId: tx.id, providerStatus: result.status, settled: reconciliation.settled },
      "Expiry worker: Afribapay status reconciled",
    );
  } catch (providerErr) {
    const checkedAt = new Date();
    const lookupMetadata = afribapayStatusLookupFailureMetadata(metadata, providerErr, checkedAt);
    await db.update(transactionsTable).set({
      metadata: lookupMetadata,
      updatedAt: checkedAt,
    }).where(and(
      eq(transactionsTable.id, tx.id),
      eq(transactionsTable.status, "PENDING"),
    ));
    const diagnostic = providerErr instanceof AfribapayApiError
      ? { statusCode: providerErr.statusCode, requestId: providerErr.requestId }
      : {};
    logger.warn(
      { txId: tx.id, ...diagnostic },
      "Expiry worker: Afribapay status unavailable; keeping transaction pending",
    );
  }
}

async function expireStaleTransactions(): Promise<void> {
  try {
    // Fiat-to-USDT conversions are deliberately pending for up to 15 seconds.
    // If the process stopped during that window, fail the abandoned request;
    // wallet balances are changed only in the same transaction that marks it
    // successful, so this recovery path never needs to issue a refund.
    const abandonedExchangeCutoff = new Date(Date.now() - 2 * 60 * 1000);
    const pendingExchanges = await db
      .select()
      .from(transactionsTable)
      .where(and(
        eq(transactionsTable.status, "PENDING"),
        eq(transactionsTable.operator, "EXCHANGE"),
        lt(transactionsTable.createdAt, abandonedExchangeCutoff),
      ));

    for (const tx of pendingExchanges) {
      const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
      if (metadata.exchangeType !== "FIAT_TO_USDT") continue;
      const failedAt = new Date();
      await db.update(transactionsTable).set({
        status: "FAILED",
        metadata: {
          ...metadata,
          failedAt: failedAt.toISOString(),
          failureReason: "Demande interrompue avant la conversion.",
        },
        updatedAt: failedAt,
      }).where(and(
        eq(transactionsTable.id, tx.id),
        eq(transactionsTable.status, "PENDING"),
      ));
      logger.warn({ txId: tx.id }, "Expiry worker: abandoned fiat-to-USDT exchange failed safely");
    }

    // AccountPe does not retry payout webhooks. Start its authoritative status
    // checks one minute after initiation, then throttle to one request/minute.
    const accountPePayoutCutoff = new Date(Date.now() - 60_000);
    const pendingWithdrawals = await db.select().from(transactionsTable).where(and(
      eq(transactionsTable.status, "PENDING"),
      eq(transactionsTable.type, "WITHDRAWAL"),
      lt(transactionsTable.createdAt, accountPePayoutCutoff),
    ));
    for (const tx of pendingWithdrawals) {
      const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
      if (String(metadata.provider ?? "").toUpperCase() !== "ACCOUNTPE") continue;
      await reconcileAccountPePayout(tx);
    }

    const paydunyaCutoff = new Date(Date.now() - 60_000);
    const pendingPaydunyaTransactions = await db.select().from(transactionsTable).where(and(
      eq(transactionsTable.status, "PENDING"),
      lt(transactionsTable.createdAt, paydunyaCutoff),
      or(
        eq(transactionsTable.type, "DEPOSIT"),
        eq(transactionsTable.type, "WITHDRAWAL"),
      ),
    ));
    for (const tx of pendingPaydunyaTransactions) {
      const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
      if (String(metadata.provider ?? "").toUpperCase() !== "PAYDUNYA") continue;
      const lastSyncedAt = Date.parse(String(metadata.paydunyaStatusSyncedAt ?? ""));
      if (Number.isFinite(lastSyncedAt) && Date.now() - lastSyncedAt < 60_000) continue;
      try {
        await reconcilePaydunyaTransaction(tx);
      } catch (providerErr) {
        logger.warn(
          { providerErr, txId: tx.id },
          "Expiry worker: PayDunya status verification unavailable; keeping transaction pending",
        );
      }
    }

    const meSombCutoff = new Date(Date.now() - 60_000);
    const pendingMeSombTransactions = await db.select().from(transactionsTable).where(and(
      eq(transactionsTable.status, "PENDING"),
      lt(transactionsTable.createdAt, meSombCutoff),
      or(
        eq(transactionsTable.type, "DEPOSIT"),
        eq(transactionsTable.type, "WITHDRAWAL"),
      ),
    ));
    for (const tx of pendingMeSombTransactions) {
      const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
      if (String(metadata.provider ?? "").toUpperCase() !== "MESOMB") continue;
      const lastSyncedAt = Date.parse(String(metadata.mesombStatusSyncedAt ?? ""));
      if (Number.isFinite(lastSyncedAt) && Date.now() - lastSyncedAt < 60_000) continue;
      try {
        await reconcileMeSombTransaction(tx);
      } catch (providerErr) {
        logger.warn(
          { providerErr, txId: tx.id },
          "Expiry worker: MeSomb status verification unavailable; keeping transaction pending",
        );
      }
    }

    const cutoff = new Date(Date.now() - EXPIRY_MINUTES * 60 * 1000);

    // Exclude exchange transactions (operator = 'EXCHANGE') — those stay PENDING
    // until admin explicitly approves or rejects them via the exchange management flow.
    // Use OR to also allow NULL operators (regular non-exchange transactions).
    const stale = await db
      .select()
      .from(transactionsTable)
      .where(
        and(
          eq(transactionsTable.status, "PENDING"),
          lt(transactionsTable.createdAt, cutoff),
          or(
            isNull(transactionsTable.operator),
            ne(transactionsTable.operator, "EXCHANGE"),
          ),
        ),
      );

    if (stale.length === 0) return;

    logger.info({ count: stale.length }, "Expiry worker: found stale PENDING transactions");

    for (const tx of stale) {
      try {
        const metadata = (tx.metadata as Record<string, unknown> | null) ?? {};
        if (tx.type === "WITHDRAWAL" && metadata.providerManualPending === true) {
          continue;
        }
        const isPawaPay = String(metadata.provider ?? "").toUpperCase() === "PAWAPAY";
        const isAccountPePayout =
          String(metadata.provider ?? "").toUpperCase() === "ACCOUNTPE" &&
          tx.type === "WITHDRAWAL";

        const isPaydunya = String(metadata.provider ?? "").toUpperCase() === "PAYDUNYA";
        const isMeSomb = String(metadata.provider ?? "").toUpperCase() === "MESOMB";
        if (isAccountPePayout || isPaydunya || isMeSomb) continue;

        // Afribapay PENDING is not a final outcome. Reconcile with the provider
        // before settling; HTTP errors and timeouts must never release a payout.
        if (
          String(metadata.provider ?? "").toUpperCase() === "AFRIBAPAY" &&
          tx.type === "WITHDRAWAL"
        ) {
          await reconcileAfribapayTransaction(tx);
          continue;
        }

        // pawaPay may legitimately remain ACCEPTED for longer than our local
        // timeout. Never fail/refund it without an authoritative provider
        // final state, otherwise a late payout could complete after a refund.
        if (isPawaPay) {
          if (!tx.providerReference) {
            logger.warn({ txId: tx.id }, "Expiry worker: pawaPay transaction has no provider reference; keeping pending");
            continue;
          }
          try {
            const providerResult = pawaResultStatus(
              tx.type === "WITHDRAWAL"
                ? await getPayoutStatus(tx.providerReference)
                : await getDepositStatus(tx.providerReference),
            );
            const verifiedStatus = pawaFinalStatus(providerResult.status);
            if (!verifiedStatus) {
              logger.info(
                { txId: tx.id, providerStatus: providerResult.status },
                "Expiry worker: pawaPay transaction is still non-final",
              );
              continue;
            }
            const settled = await settleProviderTransaction(tx.id, verifiedStatus);
            if (settled) {
              dispatchWebhook(
                tx.userId,
                buildTxPayload({ ...tx, status: verifiedStatus, updatedAt: new Date() }),
                getNotificationUrl(tx.metadata),
              );
            }
          } catch (providerErr) {
            logger.warn(
              { providerErr, txId: tx.id },
              "Expiry worker: pawaPay verification unavailable; keeping transaction pending",
            );
          }
          continue;
        }

        // Do not expire an in-flight admin retry: a late provider confirmation
        // must still settle the original reserved withdrawal before any refund.
        if (
          tx.type === "WITHDRAWAL" &&
          typeof metadata.providerActiveRetryReference === "string" &&
          metadata.providerActiveRetryReference.length > 0
        ) {
          continue;
        }

        const expiredAt = new Date();
        await db.update(transactionsTable).set({
          metadata: {
            ...metadata,
            expiredAt: expiredAt.toISOString(),
            expireReason: `Aucune confirmation après ${EXPIRY_MINUTES} minutes`,
          },
          updatedAt: expiredAt,
        }).where(and(eq(transactionsTable.id, tx.id), eq(transactionsTable.status, "PENDING")));
        const settled = await settleProviderTransaction(tx.id, "FAILED");
        if (settled) {
          dispatchWebhook(tx.userId, buildTxPayload({ ...tx, status: "FAILED", updatedAt: expiredAt }), getNotificationUrl(tx.metadata));
          logger.info(
            { txId: tx.id, reference: tx.reference, type: tx.type },
            "Expiry worker: transaction expired",
          );
        }
      } catch (txErr) {
        logger.error({ txErr, txId: tx.id }, "Expiry worker: error expiring single transaction");
      }
    }
  } catch (err) {
    logger.error({ err }, "Expiry worker: error during stale transaction sweep");
  }
}

export function startExpiryWorker(): void {
  logger.info(
    { expiryMinutes: EXPIRY_MINUTES, intervalMs: WORKER_INTERVAL_MS },
    "Transaction expiry worker started",
  );
  // Run once immediately on startup (catches any leftover stale transactions)
  void expireStaleTransactions();
  // Then run on interval
  setInterval(() => void expireStaleTransactions(), WORKER_INTERVAL_MS);
}
