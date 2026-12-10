import { pool } from "@workspace/db";
import { mergeProviderPayoutSettlementMetadata } from "./payoutRetryState";

type SettlementConnection = {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; rowCount?: number; affectedRows?: number }>;
};

/** Reserves a withdrawal exactly once and never permits a negative balance. */
export async function reserveWithdrawal(
  transactionId: number,
  walletId: number,
  amount: number,
): Promise<boolean> {
  const conn = await pool.connect();
  try {
    await conn.query("BEGIN");
    const { rows: transactions } = await conn.query<{ status: string }>(
      "SELECT status FROM transactions WHERE id=$1 FOR UPDATE",
      [transactionId],
    );
    if (!transactions[0] || transactions[0].status !== "PENDING") {
      await conn.query("ROLLBACK");
      return false;
    }
    const ledger = await conn.query(
      `INSERT INTO wallet_ledger (transaction_id, wallet_id, movement_type, amount)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (transaction_id, movement_type) DO NOTHING
       RETURNING id`,
      [transactionId, walletId, "RESERVATION", amount],
    );
    if (ledger.rowCount === 0) {
      await conn.query("COMMIT");
      return true;
    }
    const debit = await conn.query(
      "UPDATE wallets SET balance=balance-$1, updated_at=NOW() WHERE id=$2 AND balance >= $3",
      [amount, walletId, amount],
    );
    if (debit.rowCount === 0) {
      throw new Error("Insufficient country-wallet balance");
    }
    await conn.query("COMMIT");
    return true;
  } catch (err) {
    await conn.query("ROLLBACK");
    throw err;
  } finally {
    conn.release();
  }
}

/** Internal connection-level implementation, also used by deterministic settlement tests. */
export async function settleProviderTransactionWithConnection(
  conn: SettlementConnection,
  transactionId: number,
  status: "SUCCESS" | "FAILED",
  metadataPatch?: Record<string, unknown>,
): Promise<boolean> {
  try {
    await conn.query("BEGIN");
    const { rows } = await conn.query<any>("SELECT * FROM transactions WHERE id=$1 FOR UPDATE", [transactionId]);
    const tx = rows[0];
    if (!tx || tx.status !== "PENDING") { await conn.query("ROLLBACK"); return false; }
    const movement = status === "SUCCESS" && (tx.type === "DEPOSIT" || tx.type === "CARD_DEPOSIT") ? "CREDIT"
      : status === "FAILED" && tx.type === "WITHDRAWAL" ? "REFUND" : null;
    if (movement) {
      let walletId: number | null = null;
      let amount: number | null = null;

      if (movement === "REFUND") {
        const { rows: reservations } = await conn.query<{ wallet_id: number; amount: string }>(
          "SELECT wallet_id, amount FROM wallet_ledger WHERE transaction_id=$1 AND movement_type='RESERVATION' FOR UPDATE",
          [tx.id],
        );
        if (reservations[0]) {
          walletId = Number(reservations[0].wallet_id);
          amount = Number(reservations[0].amount);
        }
      }

      if (walletId === null) {
        const country = tx.currency === "USDT" ? "ZZ" : tx.country;
        if (!country) throw new Error("Cannot settle fiat transaction without a country");
        const { rows: wallets } = await conn.query<{ id: number }>(
          "SELECT id FROM wallets WHERE user_id=$1 AND currency=$2 AND country=$3 FOR UPDATE",
          [tx.user_id, tx.currency, country],
        );
        if (!wallets[0]) throw new Error("Country wallet missing during settlement");
        walletId = Number(wallets[0].id);
      }

      amount ??= movement === "CREDIT"
        ? Number(tx.net_amount)
        : Number(tx.net_amount) + Number(tx.fee);
      if (!Number.isFinite(amount)) throw new Error("Invalid wallet settlement amount");

      const ledger = await conn.query(
        `INSERT INTO wallet_ledger (transaction_id, wallet_id, movement_type, amount)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (transaction_id, movement_type) DO NOTHING
         RETURNING id`,
        [tx.id, walletId, movement, amount],
      );
      if ((ledger.rowCount ?? 0) > 0) {
        const walletUpdate = await conn.query(
          "UPDATE wallets SET balance=balance+$1, updated_at=NOW() WHERE id=$2",
          [amount, walletId],
        );
        if ((walletUpdate.rowCount ?? walletUpdate.affectedRows ?? 0) === 0) {
          throw new Error("Country wallet missing during settlement");
        }
      }
    }

    const rawMetadata = typeof tx.metadata === "string"
      ? (() => {
          try { return JSON.parse(tx.metadata) as unknown; } catch { return null; }
        })()
      : tx.metadata;
    const metadataObject = rawMetadata && typeof rawMetadata === "object" && !Array.isArray(rawMetadata)
      ? rawMetadata as Record<string, unknown>
      : null;
    const hasActiveRetry = typeof metadataObject?.providerActiveRetryReference === "string";
    const settlementMetadataPatch = hasActiveRetry && typeof tx.provider_reference === "string"
      ? { ...metadataPatch, providerRetryProviderReference: tx.provider_reference }
      : metadataPatch;
    const settledMetadata = settlementMetadataPatch || hasActiveRetry
      ? mergeProviderPayoutSettlementMetadata(tx.metadata, status, settlementMetadataPatch)
      : null;
    const updateResult = settledMetadata
      ? await conn.query(
          "UPDATE transactions SET status=$1, metadata=$2::jsonb, updated_at=NOW() WHERE id=$3 AND status='PENDING'",
          [
            status,
            JSON.stringify(settledMetadata),
            tx.id,
          ],
        )
      : await conn.query(
          "UPDATE transactions SET status=$1, updated_at=NOW() WHERE id=$2 AND status='PENDING'",
          [status, tx.id],
        );
    if ((updateResult.rowCount ?? (updateResult as any).affectedRows ?? 0) === 0) {
      throw new Error("Transaction status changed during settlement");
    }

    await conn.query("COMMIT"); return true;
  } catch (err) { await conn.query("ROLLBACK"); throw err; }
}

export async function settleProviderTransaction(
  transactionId: number,
  status: "SUCCESS" | "FAILED",
  metadataPatch?: Record<string, unknown>,
): Promise<boolean> {
  const conn = await pool.connect();
  try {
    return await settleProviderTransactionWithConnection(conn, transactionId, status, metadataPatch);
  } finally {
    conn.release();
  }
}
