import { db, pgQuery } from "@workspace/db";
import { transactionsTable } from "@workspace/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { affectedRows } from "./dbResult";
import {
  generateReference,
} from "../services/feeService";
import {
  getPixPayDocumentedServiceId,
  isPixPayDocumentedRouteImplemented,
} from "./pixpay-catalog";
import {
  callPixPayAirtime,
  getApiKey,
  getOperatorFlow,
  type PixPayCallResult,
} from "./pixpay";
import {
  getMavianceServiceNumber as getMavianceRouteNumber,
  isMavianceSuccess,
  isMavianceFailed,
  normalizeMaviancePhone as normalizeMavianceRoutePhone,
  initiateWithdrawal as initiateMaviancePayout,
} from "./maviance";
import {
  initiatePayout as initiatePawaPayout,
  normalizePawaPayPhone,
  pawaFinalStatus,
  pawaResultStatus,
  type PawaPayResult,
} from "./pawapay";
import {
  createAfribapayPayout,
  getAfribapayRoute,
  getAfribapayTransactionStatus,
  isAfribapayConfigured,
  type AfribapayTransaction,
} from "./afribapay";
import { settleAfribapayResult } from "./afribapaySettlement";
import {
  createMeSombPayout,
  getMeSombServiceForRoute,
  isMeSombConfigured,
  isMeSombDefinitiveFailure,
  MeSombApiError,
  type MeSombService,
} from "./mesomb";
import { settleMeSombTransaction } from "./mesombSettlement";
import {
  createPaydunyaDisbursement,
  getPaydunyaChannel,
  isPaydunyaConfigured,
  normalizePaydunyaPhone,
  PaydunyaApiError,
  submitPaydunyaDisbursement,
} from "./paydunya";
import { reconcilePaydunyaTransaction } from "./paydunyaSettlement";
import {
  getProviderInsufficientBalanceEvidence,
  beginProviderPayoutRetry,
  updateProviderPayoutRetry,
  markProviderPayoutManualPending,
  type ProviderRetryAttempt,
} from "./payoutRetryState";
import { settleProviderTransaction } from "./walletSettlement";
import { buildTxPayload, dispatchWebhook, getNotificationUrl } from "./webhookDispatch";
import { createNotification } from "./notify";

const PAYOUT_SERVICE_TABLES = {
  pixpay_services: sql.raw("pixpay_services"),
  maviance_services: sql.raw("maviance_services"),
} as const;

type TransactionRecord = typeof transactionsTable.$inferSelect;
type PayoutRouteTransaction = Pick<
  TransactionRecord,
  "country" | "operator" | "currency" | "phone" | "metadata"
>;
export type ManualPayoutProvider =
  | "PIXPAY"
  | "MAVIANCE"
  | "PAWAPAY"
  | "PAYDUNYA"
  | "MESOMB"
  | "AFRIBAPAY";

const MANUAL_PAYOUT_PROVIDERS: ManualPayoutProvider[] = [
  "AFRIBAPAY",
  "MESOMB",
  "PAWAPAY",
  "PAYDUNYA",
  "MAVIANCE",
  "PIXPAY",
];

export class ManualPayoutRetryError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ManualPayoutRetryError";
  }
}

export interface ManualPayoutRetryResult {
  transactionId: number;
  attemptReference: string;
  provider: ManualPayoutProvider;
  status: "PENDING" | "SUCCESS" | "FAILED";
  manualPending: boolean;
}

function metadataOf(tx: TransactionRecord): Record<string, unknown> {
  return tx.metadata && typeof tx.metadata === "object" && !Array.isArray(tx.metadata)
    ? tx.metadata as Record<string, unknown>
    : {};
}

function requiredRouteParts(tx: PayoutRouteTransaction) {
  const country = tx.country?.trim().toUpperCase();
  const operator = tx.operator?.trim().toUpperCase();
  const currency = tx.currency.trim().toUpperCase();
  if (!country || !operator || !currency || !tx.phone) return null;
  return { country, operator, currency, phone: tx.phone };
}

async function getDatabaseServiceId(
  table: "pixpay_services" | "maviance_services",
  tx: PayoutRouteTransaction,
): Promise<number | null> {
  const route = requiredRouteParts(tx);
  if (!route) return null;
  try {
    const result = await db.execute(sql`
      SELECT service_id FROM ${PAYOUT_SERVICE_TABLES[table]}
      WHERE operator = ${route.operator}
        AND currency = ${route.currency}
        AND type = 'WITHDRAWAL'
        AND active = TRUE
        AND (country = ${route.country} OR country IS NULL)
      ORDER BY (country IS NOT NULL) DESC
      LIMIT 1
    `);
    const value = result.rows[0] as { service_id?: unknown } | undefined;
    const serviceId = Number(value?.service_id);
    return Number.isInteger(serviceId) && serviceId > 0 ? serviceId : null;
  } catch {
    return null;
  }
}

async function getPixPayServiceId(tx: PayoutRouteTransaction): Promise<number | null> {
  const route = requiredRouteParts(tx);
  if (!route || !isPixPayDocumentedRouteImplemented(route.country, route.operator, "WITHDRAWAL")) {
    return null;
  }
  if (process.env["PIXPAY_ENV"] !== "production") {
    const documentedId = getPixPayDocumentedServiceId(route.country, route.operator, "WITHDRAWAL");
    if (documentedId !== null) return documentedId;
  }
  return getDatabaseServiceId("pixpay_services", tx);
}

async function getPawaPayProviderCode(tx: PayoutRouteTransaction): Promise<string | null> {
  const route = requiredRouteParts(tx);
  if (!route) return null;
  try {
    const result = await db.execute(sql`
      SELECT provider_code FROM pawapay_services
      WHERE country = ${route.country}
        AND operator = ${route.operator}
        AND currency = ${route.currency}
        AND type = 'WITHDRAWAL'
        AND active = TRUE
      LIMIT 1
    `);
    const value = result.rows[0] as { provider_code?: unknown } | undefined;
    return typeof value?.provider_code === "string" && value.provider_code.trim()
      ? value.provider_code.trim()
      : null;
  } catch {
    return null;
  }
}

async function providerIsAvailable(
  tx: PayoutRouteTransaction,
  provider: ManualPayoutProvider,
): Promise<boolean> {
  const route = requiredRouteParts(tx);
  if (!route) return false;
  const metadata = tx.metadata && typeof tx.metadata === "object" && !Array.isArray(tx.metadata)
    ? tx.metadata as Record<string, unknown>
    : {};

  try {
    switch (provider) {
      case "AFRIBAPAY": {
        if (!isAfribapayConfigured("WITHDRAWAL")) return false;
        const afribaRoute = await getAfribapayRoute(
          route.country,
          route.operator,
          route.currency,
          "WITHDRAWAL",
        );
        return Boolean(afribaRoute?.supportsPayout);
      }
      case "MESOMB":
        return isMeSombConfigured() &&
          Boolean(await getMeSombServiceForRoute(route.country, route.operator));
      case "PAWAPAY":
        return Boolean(process.env["PAWAPAY_API_TOKEN"]?.trim()) &&
          Boolean(await getPawaPayProviderCode(tx));
      case "PAYDUNYA":
        return isPaydunyaConfigured("WITHDRAWAL") &&
          Boolean(getPaydunyaChannel(route.country, route.operator, "WITHDRAWAL"));
      case "MAVIANCE":
        return Boolean(process.env["MAVIANCE_PUBLIC_KEY"]?.trim()) &&
          Boolean(process.env["MAVIANCE_SECRET"]?.trim()) &&
          Boolean(await getDatabaseServiceId("maviance_services", tx));
      case "PIXPAY":
        if (
          process.env["PIXPAY_ENV"] !== "production" ||
          getOperatorFlow(route.operator, route.country) !== "STANDARD"
        ) return false;
        getApiKey(route.currency);
        return Boolean(await getPixPayServiceId(tx));
    }
  } catch {
    return false;
  }
}

export async function getAvailableManualPayoutProviders(
  tx: PayoutRouteTransaction,
): Promise<ManualPayoutProvider[]> {
  const checks = await Promise.all(
    MANUAL_PAYOUT_PROVIDERS.map(async (provider) => ({
      provider,
      available: await providerIsAvailable(tx, provider),
    })),
  );
  return checks.filter((item) => item.available).map((item) => item.provider);
}

function getAttempts(metadata: Record<string, unknown>): ProviderRetryAttempt[] {
  const value = metadata.providerRetryAttempts;
  if (!Array.isArray(value)) return [];
  return value.filter((attempt): attempt is ProviderRetryAttempt =>
    Boolean(attempt) &&
    typeof attempt === "object" &&
    typeof (attempt as ProviderRetryAttempt).reference === "string" &&
    typeof (attempt as ProviderRetryAttempt).provider === "string",
  );
}

function providerReferenceFromMetadata(metadata: Record<string, unknown>): string | null {
  return typeof metadata.providerRetryProviderReference === "string"
    ? metadata.providerRetryProviderReference
    : null;
}

async function saveRetryProgress(
  transactionId: number,
  provider: ManualPayoutProvider,
  reference: string,
  metadata: Record<string, unknown>,
  status: "PENDING" | "INSUFFICIENT_BALANCE",
  providerReference: string | null,
  providerResponse?: unknown,
): Promise<Record<string, unknown>> {
  const evidence = providerResponse === undefined
    ? undefined
    : getProviderInsufficientBalanceEvidence(providerResponse);
  if (status === "INSUFFICIENT_BALANCE" && !evidence?.isInsufficientBalance) {
    throw new Error("A manual payout retry requires an explicit insufficient-balance response.");
  }
  const next = status === "INSUFFICIENT_BALANCE" && evidence?.isInsufficientBalance
    ? markProviderPayoutManualPending(metadata, {
        provider,
        reference,
        evidence,
        providerReference,
      })
    : updateProviderPayoutRetry(metadata, {
        provider,
        reference,
        status,
        providerReference,
        evidence,
      });
  await db.update(transactionsTable).set({
    providerReference,
    metadata: next,
    updatedAt: new Date(),
  }).where(and(
    eq(transactionsTable.id, transactionId),
    eq(transactionsTable.status, "PENDING"),
  ));
  return next;
}

async function restoreManualQueueAfterPreflightFailure(
  transactionId: number,
  provider: ManualPayoutProvider,
  reference: string,
  metadata: Record<string, unknown>,
  error: ManualPayoutRetryError,
): Promise<void> {
  const now = new Date().toISOString();
  const attempts = getAttempts(metadata);
  const index = attempts.findIndex((attempt) => attempt.reference === reference);
  const failedAttempt: ProviderRetryAttempt = {
    reference,
    provider,
    status: "FAILED",
    submittedAt: index >= 0 ? attempts[index].submittedAt : now,
    completedAt: now,
    providerReference: null,
    errorCode: error.code,
    errorMessage: error.message,
  };
  if (index >= 0) attempts[index] = failedAttempt;
  else attempts.push(failedAttempt);
  const restoredMetadata = {
    ...metadata,
    provider,
    providerManualPending: true,
    providerManualReason: "RETRY_PRECHECK_FAILED",
    providerManualMessage: error.message,
    providerManualErrorCode: error.code,
    providerActiveRetryReference: null,
    providerRetryState: "MANUAL",
    providerRetryAttempts: attempts,
    providerRetryProviderReference: null,
  };
  await db.update(transactionsTable).set({
    providerReference: null,
    metadata: restoredMetadata,
    updatedAt: new Date(),
  }).where(and(
    eq(transactionsTable.id, transactionId),
    eq(transactionsTable.status, "PENDING"),
  ));
}

async function settleRetry(
  tx: TransactionRecord,
  provider: ManualPayoutProvider,
  reference: string,
  status: "SUCCESS" | "FAILED",
  metadata: Record<string, unknown>,
  providerReference: string | null,
): Promise<ManualPayoutRetryResult> {
  await db.update(transactionsTable).set({
    providerReference,
    metadata: {
      ...metadata,
      providerRetryProviderReference: providerReference,
    },
    updatedAt: new Date(),
  }).where(and(
    eq(transactionsTable.id, tx.id),
    eq(transactionsTable.status, "PENDING"),
  ));

  const settled = await settleProviderTransaction(tx.id, status);
  if (!settled) {
    const [current] = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.id, tx.id))
      .limit(1);
    if (!current || !["SUCCESS", "FAILED"].includes(current.status)) {
      throw new ManualPayoutRetryError(
        "La transaction a changé pendant la relance. Rechargez la page.",
        409,
        "TRANSACTION_CHANGED",
      );
    }
    return {
      transactionId: tx.id,
      attemptReference: reference,
      provider,
      status: current.status as "SUCCESS" | "FAILED",
      manualPending: false,
    };
  }

  const [updated] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, tx.id))
    .limit(1);
  const finalTx = updated ?? { ...tx, status, updatedAt: new Date() };
  const finalMetadata = metadataOf(finalTx);
  dispatchWebhook(
    tx.userId,
    buildTxPayload(finalTx),
    getNotificationUrl(finalMetadata),
  );
  await createNotification(
    tx.userId,
    "WITHDRAWAL",
    status === "SUCCESS" ? "Retrait confirmé" : "Retrait échoué",
    status === "SUCCESS"
      ? `Votre retrait de ${Number(tx.netAmount).toLocaleString("fr-FR")} ${tx.currency} a été effectué avec succès.`
      : `Votre retrait de ${Number(tx.amount).toLocaleString("fr-FR")} ${tx.currency} a échoué. Le montant a été recrédité.`,
    tx.id,
  );
  return {
    transactionId: tx.id,
    attemptReference: reference,
    provider,
    status,
    manualPending: false,
  };
}

function pendingResult(
  tx: TransactionRecord,
  provider: ManualPayoutProvider,
  reference: string,
): ManualPayoutRetryResult {
  return {
    transactionId: tx.id,
    attemptReference: reference,
    provider,
    status: "PENDING",
    manualPending: false,
  };
}

export async function retryManualWithdrawal(
  transactionId: number,
  provider: ManualPayoutProvider,
): Promise<ManualPayoutRetryResult> {
  const [tx] = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.id, transactionId))
    .limit(1);
  if (!tx || tx.type !== "WITHDRAWAL") {
    throw new ManualPayoutRetryError("Retrait introuvable.", 404, "WITHDRAWAL_NOT_FOUND");
  }
  const metadata = metadataOf(tx);
  if (tx.status !== "PENDING" || metadata.providerManualPending !== true) {
    throw new ManualPayoutRetryError(
      "Ce retrait n’est plus en attente de relance manuelle.",
      409,
      "MANUAL_RETRY_NOT_AVAILABLE",
    );
  }
  if (!(await providerIsAvailable(tx, provider))) {
    throw new ManualPayoutRetryError(
      "Ce fournisseur n’est pas disponible pour cet opérateur et ce pays.",
      400,
      "PROVIDER_ROUTE_UNAVAILABLE",
    );
  }
  const route = requiredRouteParts(tx);
  if (!route) {
    throw new ManualPayoutRetryError("Les données du retrait sont incomplètes.", 400, "INVALID_WITHDRAWAL");
  }
  const amount = Number(metadata.providerAmount ?? tx.netAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ManualPayoutRetryError("Le montant du retrait est invalide.", 400, "INVALID_AMOUNT");
  }

  const attemptReference = generateReference();
  const providerPayoutId = provider === "PAWAPAY" ? randomUUID() : null;
  let attemptMetadata = beginProviderPayoutRetry(metadata, {
    provider,
    reference: attemptReference,
  });
  attemptMetadata = {
    ...attemptMetadata,
    providerRetryProviderReference: providerPayoutId,
    ...(provider === "MAVIANCE" ? { mavInitiatedAt: new Date().toISOString() } : {}),
    ...(provider === "AFRIBAPAY"
      ? { afribapayOrderId: attemptReference, afribapayOperatorCode: route.operator.toLowerCase() }
      : {}),
    ...(provider === "PAYDUNYA" ? { paydunyaStatus: "created" } : {}),
  };

  const claimed = await pgQuery(
    `UPDATE transactions
     SET provider_reference = $1, metadata = $2::jsonb, updated_at = NOW()
     WHERE id = $3 AND type = 'WITHDRAWAL' AND status = 'PENDING'
       AND metadata ->> 'providerManualPending' = 'true'
     RETURNING id`,
    [providerPayoutId, JSON.stringify(attemptMetadata), transactionId],
  );
  if (affectedRows(claimed) === 0) {
    throw new ManualPayoutRetryError(
      "Une autre action a déjà pris en charge ce retrait. Rechargez la page.",
      409,
      "RETRY_ALREADY_CLAIMED",
    );
  }

  const workingTx = { ...tx, metadata: attemptMetadata, providerReference: providerPayoutId };
  let providerSubmissionStarted = false;

  try {
    if (provider === "AFRIBAPAY") {
      const afribaRoute = await getAfribapayRoute(
        route.country,
        route.operator,
        route.currency,
        "WITHDRAWAL",
      );
      if (!afribaRoute?.supportsPayout) {
        throw new ManualPayoutRetryError("Cette route Afribapay n’est plus disponible.", 400, "PROVIDER_ROUTE_UNAVAILABLE");
      }
      let result: AfribapayTransaction;
      try {
        providerSubmissionStarted = true;
        result = await createAfribapayPayout({
          country: route.country,
          operator: route.operator,
          currency: route.currency,
          phoneNumber: route.phone,
          amount,
          orderId: attemptReference,
          referenceId: attemptReference,
        });
      } catch (error) {
        const evidence = getProviderInsufficientBalanceEvidence(error);
        if (evidence.isInsufficientBalance) {
          const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
            provider, reference: attemptReference, evidence,
          });
          await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", null, error);
          return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
        }
        try {
          result = await getAfribapayTransactionStatus({ orderId: attemptReference });
        } catch {
          await saveRetryProgress(transactionId, provider, attemptReference, attemptMetadata, "PENDING", null);
          return pendingResult(tx, provider, attemptReference);
        }
      }
      const evidence = getProviderInsufficientBalanceEvidence(result);
      if (result.status === "FAILED" && evidence.isInsufficientBalance) {
        const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
          provider, reference: attemptReference, evidence, providerReference: result.transaction_id ?? null,
        });
        await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", result.transaction_id ?? null, result);
        return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
      }
      const response = await settleAfribapayResult(workingTx, result);
      if (response.status === "SUCCESS" || response.status === "FAILED") {
        return {
          transactionId,
          attemptReference,
          provider,
          status: response.status,
          manualPending: false,
        };
      }
      return pendingResult(tx, provider, attemptReference);
    }

    if (provider === "MESOMB") {
      const service = await getMeSombServiceForRoute(route.country, route.operator);
      if (!service) throw new ManualPayoutRetryError("Cette route MeSomb n’est plus disponible.", 400, "PROVIDER_ROUTE_UNAVAILABLE");
      let result;
      try {
        providerSubmissionStarted = true;
        result = await createMeSombPayout({
          amount,
          currency: route.currency,
          country: route.country,
          service: service as MeSombService,
          phone: route.phone,
          reference: attemptReference,
        });
      } catch (error) {
        const evidence = getProviderInsufficientBalanceEvidence(error);
        if (evidence.isInsufficientBalance) {
          const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
            provider, reference: attemptReference, evidence,
          });
          await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", null, error);
          return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
        }
        if (isMeSombDefinitiveFailure(error)) {
          return settleRetry(tx, provider, attemptReference, "FAILED", {
            ...attemptMetadata,
            mesombErrorCode: error instanceof MeSombApiError ? error.code ?? "REQUEST_FAILED" : "REQUEST_FAILED",
          }, null);
        }
        await saveRetryProgress(transactionId, provider, attemptReference, attemptMetadata, "PENDING", null);
        return pendingResult(tx, provider, attemptReference);
      }
      const evidence = getProviderInsufficientBalanceEvidence(result);
      if (evidence.isInsufficientBalance) {
        const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
          provider, reference: attemptReference, evidence,
        });
        await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", null, result);
        return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
      }
      if (!result.transaction && result.success === false) {
        return settleRetry(tx, provider, attemptReference, "FAILED", {
          ...attemptMetadata,
          mesombErrorCode: String(result.status ?? "REQUEST_REJECTED"),
        }, null);
      }
      if (result.transaction) {
        const settlement = await settleMeSombTransaction(workingTx, {
          ...result.transaction,
          status: result.transaction.status ?? result.status,
        });
        if (settlement.state === "SETTLED") {
          return {
            transactionId,
            attemptReference,
            provider,
            status: settlement.status,
            manualPending: false,
          };
        }
      }
      return pendingResult(tx, provider, attemptReference);
    }

    if (provider === "PAWAPAY") {
      const code = await getPawaPayProviderCode(tx);
      if (!code || !providerPayoutId) {
        throw new ManualPayoutRetryError("Cette route pawaPay n’est plus disponible.", 400, "PROVIDER_ROUTE_UNAVAILABLE");
      }
      providerSubmissionStarted = true;
      const result = await initiatePawaPayout({
        amount,
        currency: route.currency,
        phone: normalizePawaPayPhone(route.phone, route.country),
        provider: code,
        payoutId: providerPayoutId,
      });
      const state = pawaResultStatus(result);
      const finalStatus = state.status.toUpperCase() === "REJECTED"
        ? "FAILED"
        : pawaFinalStatus(state.status);
      const evidence = getProviderInsufficientBalanceEvidence(state.failureReason ?? result);
      if (finalStatus === "FAILED" && evidence.isInsufficientBalance) {
        const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
          provider,
          reference: attemptReference,
          evidence,
          providerReference: state.payoutId ?? providerPayoutId,
        });
        await saveRetryProgress(
          transactionId,
          provider,
          attemptReference,
          manualMetadata,
          "INSUFFICIENT_BALANCE",
          state.payoutId ?? providerPayoutId,
          state.failureReason ?? result,
        );
        return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
      }
      const providerReference = state.payoutId ?? providerPayoutId;
      const nextMetadata = {
        ...attemptMetadata,
        providerRetryProviderReference: providerReference,
        pawaStatus: state.status,
        pawaFailureCode: state.failureReason?.failureCode ?? null,
      };
      if (finalStatus) {
        return settleRetry(tx, provider, attemptReference, finalStatus, nextMetadata, providerReference);
      }
      await saveRetryProgress(transactionId, provider, attemptReference, nextMetadata, "PENDING", providerReference);
      return pendingResult(tx, provider, attemptReference);
    }

    if (provider === "PAYDUNYA") {
      const withdrawMode = getPaydunyaChannel(route.country, route.operator, "WITHDRAWAL");
      if (!withdrawMode) throw new ManualPayoutRetryError("Cette route PayDunya n’est plus disponible.", 400, "PROVIDER_ROUTE_UNAVAILABLE");
      if (!Number.isInteger(amount)) {
        throw new ManualPayoutRetryError("PayDunya exige un montant entier.", 400, "INVALID_AMOUNT");
      }
      let token = "";
      try {
        providerSubmissionStarted = true;
        const created = await createPaydunyaDisbursement({
          accountAlias: normalizePaydunyaPhone(route.phone, route.country),
          amount,
          withdrawMode,
        });
        token = typeof created.disburse_token === "string" ? created.disburse_token.trim() : "";
        if (!token) throw new Error("Référence de retrait PayDunya manquante.");
      } catch (error) {
        const evidence = getProviderInsufficientBalanceEvidence(error);
        if (evidence.isInsufficientBalance) {
          const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
            provider, reference: attemptReference, evidence,
          });
          await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", null, error);
          return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
        }
        if (error instanceof PaydunyaApiError && error.status && error.status < 500) {
          return settleRetry(tx, provider, attemptReference, "FAILED", {
            ...attemptMetadata,
            paydunyaErrorCode: error.responseCode ?? error.name,
          }, null);
        }
        await saveRetryProgress(transactionId, provider, attemptReference, attemptMetadata, "PENDING", null);
        return pendingResult(tx, provider, attemptReference);
      }
      const tokenMetadata = {
        ...attemptMetadata,
        paydunyaToken: token,
        paydunyaWithdrawalMode: withdrawMode,
        providerRetryProviderReference: token,
      };
      attemptMetadata = tokenMetadata;
      await db.update(transactionsTable).set({
        providerReference: token,
        metadata: tokenMetadata,
        updatedAt: new Date(),
      }).where(and(eq(transactionsTable.id, transactionId), eq(transactionsTable.status, "PENDING")));
      try {
        providerSubmissionStarted = true;
        await submitPaydunyaDisbursement({ disburseToken: token, reference: attemptReference });
      } catch (error) {
        const evidence = getProviderInsufficientBalanceEvidence(error);
        if (evidence.isInsufficientBalance) {
          const manualMetadata = markProviderPayoutManualPending(tokenMetadata, {
            provider, reference: attemptReference, evidence, providerReference: token,
          });
          await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", token, error);
          return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
        }
      }
      const [saved] = await db.select().from(transactionsTable)
        .where(eq(transactionsTable.id, transactionId))
        .limit(1);
      const reconciliation = await reconcilePaydunyaTransaction({
        ...(saved ?? workingTx),
        providerReference: token,
        metadata: tokenMetadata,
      });
      if (reconciliation.state === "SETTLED") {
        return {
          transactionId,
          attemptReference,
          provider,
          status: reconciliation.status,
          manualPending: false,
        };
      }
      return pendingResult(tx, provider, attemptReference);
    }

    if (provider === "MAVIANCE") {
      const serviceId = await getDatabaseServiceId("maviance_services", tx);
      if (!serviceId) throw new ManualPayoutRetryError("Cette route Maviance n’est plus disponible.", 400, "PROVIDER_ROUTE_UNAVAILABLE");
      let result;
      try {
        providerSubmissionStarted = true;
        result = await initiateMaviancePayout({
          serviceId,
          amount,
          currency: route.currency,
          phone: normalizeMavianceRoutePhone(route.phone, route.country),
          serviceNumber: getMavianceRouteNumber(route.country, route.operator, route.phone),
          trid: attemptReference,
        });
      } catch (error) {
        const evidence = getProviderInsufficientBalanceEvidence(error);
        if (evidence.isInsufficientBalance) {
          const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
            provider, reference: attemptReference, evidence,
          });
          await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", null, error);
          return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
        }
        await saveRetryProgress(transactionId, provider, attemptReference, attemptMetadata, "PENDING", null);
        return pendingResult(tx, provider, attemptReference);
      }
      const evidence = getProviderInsufficientBalanceEvidence(result.collect);
      if (isMavianceFailed(result.collect.status) && evidence.isInsufficientBalance) {
        const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
          provider, reference: attemptReference, evidence, providerReference: result.payToken,
        });
        await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", result.payToken, result.collect);
        return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
      }
      const mavMetadata = {
        ...attemptMetadata,
        providerRetryProviderReference: result.payToken,
        mavPayToken: result.payToken,
        mavQuoteId: result.quote.quoteId,
        mavCollectStatus: result.collect.status,
        mavErrorCode: result.collect.errorCode,
        mavMessage: result.collect.message,
      };
      if (isMavianceFailed(result.collect.status)) {
        return settleRetry(tx, provider, attemptReference, "FAILED", mavMetadata, result.payToken);
      }
      if (isMavianceSuccess(result.collect.status)) {
        return settleRetry(tx, provider, attemptReference, "SUCCESS", mavMetadata, result.payToken);
      }
      await saveRetryProgress(transactionId, provider, attemptReference, mavMetadata, "PENDING", result.payToken);
      return pendingResult(tx, provider, attemptReference);
    }

    const serviceId = await getPixPayServiceId(tx);
    if (!serviceId) throw new ManualPayoutRetryError("Cette route PixPay n’est plus disponible.", 400, "PROVIDER_ROUTE_UNAVAILABLE");
    let pixResult: PixPayCallResult;
    try {
      providerSubmissionStarted = true;
      pixResult = await callPixPayAirtime({
        currency: route.currency,
        serviceId,
        amount,
        phone: route.phone,
        customData: attemptReference,
      });
    } catch (error) {
      const evidence = getProviderInsufficientBalanceEvidence(error);
      if (evidence.isInsufficientBalance) {
        const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
          provider, reference: attemptReference, evidence,
        });
        await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", null, error);
        return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
      }
      await saveRetryProgress(transactionId, provider, attemptReference, attemptMetadata, "PENDING", null);
      return pendingResult(tx, provider, attemptReference);
    }
    const pixMetadata = {
      ...attemptMetadata,
      providerRetryProviderReference: pixResult.pixTransactionId,
      pixState: pixResult.state,
      pixMessage: pixResult.message,
      smsLink: pixResult.smsLink,
    };
    const pixFailed = ["FAILED", "REJECTED"].includes(pixResult.state.toUpperCase());
    const evidence = getProviderInsufficientBalanceEvidence(pixResult);
    if (pixFailed && evidence.isInsufficientBalance) {
      const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
        provider,
        reference: attemptReference,
        evidence,
        providerReference: pixResult.pixTransactionId,
      });
      await saveRetryProgress(transactionId, provider, attemptReference, manualMetadata, "INSUFFICIENT_BALANCE", pixResult.pixTransactionId, pixResult);
      return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
    }
    if (pixFailed) {
      return settleRetry(tx, provider, attemptReference, "FAILED", pixMetadata, pixResult.pixTransactionId);
    }
    await saveRetryProgress(transactionId, provider, attemptReference, pixMetadata, "PENDING", pixResult.pixTransactionId);
    return pendingResult(tx, provider, attemptReference);
  } catch (error) {
    if (error instanceof ManualPayoutRetryError) {
      if (!providerSubmissionStarted) {
        await restoreManualQueueAfterPreflightFailure(
          transactionId,
          provider,
          attemptReference,
          attemptMetadata,
          error,
        );
      }
      throw error;
    }
    const evidence = getProviderInsufficientBalanceEvidence(error);
    if (evidence.isInsufficientBalance) {
      const manualMetadata = markProviderPayoutManualPending(attemptMetadata, {
        provider,
        reference: attemptReference,
        evidence,
        providerReference: providerReferenceFromMetadata(attemptMetadata),
      });
      await saveRetryProgress(
        transactionId,
        provider,
        attemptReference,
        manualMetadata,
        "INSUFFICIENT_BALANCE",
        providerReferenceFromMetadata(attemptMetadata),
        error,
      );
      return { ...pendingResult(tx, provider, attemptReference), manualPending: true };
    }
    await saveRetryProgress(
      transactionId,
      provider,
      attemptReference,
      attemptMetadata,
      "PENDING",
      providerReferenceFromMetadata(attemptMetadata),
    );
    return pendingResult(tx, provider, attemptReference);
  }
}

export function getManualPayoutAttempts(metadata: Record<string, unknown>): ProviderRetryAttempt[] {
  return getAttempts(metadata);
}
