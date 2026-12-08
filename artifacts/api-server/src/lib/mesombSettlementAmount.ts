export type MeSombAmountFields = {
  amount?: number | string;
  fees?: number | string;
  trxamount?: number | string;
};

export function getMeSombSettlementAmount(
  transactionType: string,
  transaction: MeSombAmountFields,
): { amount: number; field: "amount" | "trxamount" } {
  const hasTransactionAmount = transactionType === "DEPOSIT" && transaction.trxamount != null;
  const field = hasTransactionAmount ? "trxamount" : "amount";
  const rawAmount = hasTransactionAmount ? transaction.trxamount : transaction.amount;
  return { amount: Number(rawAmount), field };
}
