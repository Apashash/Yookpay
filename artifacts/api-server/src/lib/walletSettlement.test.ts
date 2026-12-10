import assert from "node:assert/strict";
import test from "node:test";
import { settleProviderTransactionWithConnection } from "./walletSettlement";

class SettlementConnection {
  calls: Array<{ sql: string; params: unknown[] }> = [];
  refundInsertRowCount = 1;
  txStatus = "PENDING";
  txCountry: string | null = null;

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
    this.calls.push({ sql, params });
    if (sql.includes("SELECT * FROM transactions")) {
      return {
        rows: [{
          id: 42,
          type: "WITHDRAWAL",
          status: this.txStatus,
          user_id: 9,
          currency: "XAF",
          country: this.txCountry,
          net_amount: "500.00",
          fee: "24.00",
          metadata: { walletDebit: 524 },
        }] as T[],
        rowCount: 1,
      };
    }
    if (sql.includes("SELECT wallet_id, amount FROM wallet_ledger")) {
      return { rows: [{ wallet_id: 7, amount: "524.00" }] as T[], rowCount: 1 };
    }
    if (sql.includes("INSERT INTO wallet_ledger")) {
      return { rows: [], rowCount: this.refundInsertRowCount };
    }
    if (sql.includes("UPDATE transactions")) {
      return { rows: [], rowCount: 1 };
    }
    return { rows: [], rowCount: 1 };
  }
}

test("withdrawal refund uses its reservation wallet and saves admin metadata", async () => {
  const connection = new SettlementConnection();

  const settled = await settleProviderTransactionWithConnection(
    connection,
    42,
    "FAILED",
    { adminNote: "Rejet manuel" },
  );

  assert.equal(settled, true);
  const refundInsert = connection.calls.find(({ sql }) => sql.includes("INSERT INTO wallet_ledger"));
  assert.deepEqual(refundInsert?.params, [42, 7, "REFUND", 524]);

  const walletCredit = connection.calls.find(({ sql }) => sql.includes("UPDATE wallets"));
  assert.deepEqual(walletCredit?.params, [524, 7]);

  const transactionUpdate = connection.calls.find(({ sql }) => sql.includes("UPDATE transactions"));
  assert.ok(transactionUpdate?.sql.includes("metadata=$2::jsonb"));
  assert.deepEqual(JSON.parse(String(transactionUpdate?.params[1])), {
    walletDebit: 524,
    adminNote: "Rejet manuel",
  });
});

test("an existing refund ledger entry prevents a second wallet credit", async () => {
  const connection = new SettlementConnection();
  connection.refundInsertRowCount = 0;

  const settled = await settleProviderTransactionWithConnection(connection, 42, "FAILED");

  assert.equal(settled, true);
  assert.equal(connection.calls.some(({ sql }) => sql.includes("UPDATE wallets")), false);
  assert.equal(connection.calls.some(({ sql }) => sql.includes("UPDATE transactions")), true);
});

test("a transaction that is no longer pending is not settled again", async () => {
  const connection = new SettlementConnection();
  connection.txStatus = "FAILED";

  const settled = await settleProviderTransactionWithConnection(connection, 42, "FAILED");

  assert.equal(settled, false);
  assert.equal(connection.calls.some(({ sql }) => sql.includes("INSERT INTO wallet_ledger")), false);
  assert.equal(connection.calls.at(-1)?.sql, "ROLLBACK");
});
