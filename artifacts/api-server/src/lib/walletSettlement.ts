import { pool } from "@workspace/db";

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

/** Finalizes a provider transaction and its single wallet movement atomically. */
export async function settleProviderTransaction(transactionId: number, status: "SUCCESS" | "FAILED"): Promise<boolean> {
  const conn = await pool.connect();
  try {
    await conn.query("BEGIN");
    const { rows } = await conn.query<any>("SELECT * FROM transactions WHERE id=$1 FOR UPDATE", [transactionId]);
    const tx = rows[0];
    if (!tx || tx.status !== "PENDING") { await conn.query("ROLLBACK"); return false; }
    const country = tx.currency === "USDT" ? "ZZ" : tx.country;
    if (!country) throw new Error("Cannot settle fiat transaction without a country");
    const movement = status === "SUCCESS" && (tx.type === "DEPOSIT" || tx.type === "CARD_DEPOSIT") ? "CREDIT"
      : status === "FAILED" && tx.type === "WITHDRAWAL" ? "REFUND" : null;
    if (movement) {
      const { rows: wallets } = await conn.query<{ id: number }>(
        "SELECT id FROM wallets WHERE user_id=$1 AND currency=$2 AND country=$3 FOR UPDATE",
        [tx.user_id, tx.currency, country],
      );
      if (!wallets[0]) throw new Error("Country wallet missing during settlement");
      const amount = movement === "CREDIT" ? Number(tx.net_amount) : Number(tx.net_amount) + Number(tx.fee);
      const ledger = await conn.query(
        `INSERT INTO wallet_ledger (transaction_id, wallet_id, movement_type, amount)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (transaction_id, movement_type) DO NOTHING
         RETURNING id`,
        [tx.id, wallets[0].id, movement, amount],
      );
      if ((ledger.rowCount ?? 0) > 0) {
        await conn.query("UPDATE wallets SET balance=balance+$1, updated_at=NOW() WHERE id=$2", [amount, wallets[0].id]);
      }
    }
    await conn.query("UPDATE transactions SET status=$1, updated_at=NOW() WHERE id=$2 AND status='PENDING'", [status, tx.id]);
    await conn.query("COMMIT"); return true;
  } catch (err) { await conn.query("ROLLBACK"); throw err; } finally { conn.release(); }
}