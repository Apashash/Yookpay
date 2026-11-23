import { pgQuery } from "@workspace/db";
import { FEE_TABLE, type Country, type Operator } from "../services/feeService";
import { getDefaultMargin } from "./marginCache";

export type MobileMoneyTransactionType = "DEPOSIT" | "WITHDRAWAL";

export interface OperatorFeeBreakdown {
  total: number;
  providerFee: number;
  margin: number;
}

/**
 * Returns the platform-wide operator fee, falling back to the existing
 * country/operator defaults when no global override has been saved.
 */
export async function getGlobalOperatorFeeBreakdown(
  country: string,
  operator: string,
  type: MobileMoneyTransactionType,
): Promise<OperatorFeeBreakdown | undefined> {
  try {
    const result = await pgQuery<{ provider_fee: string; yook_margin: string }>(
      `SELECT provider_fee, yook_margin
       FROM global_operator_fees
       WHERE country = $1 AND operator = $2
       LIMIT 1`,
      [country.toUpperCase(), operator.toUpperCase()],
    );
    if (result.rows.length > 0) {
      const providerFee = Number(result.rows[0].provider_fee);
      const margin = Number(result.rows[0].yook_margin);
      if (Number.isFinite(providerFee) && Number.isFinite(margin)) {
        return { total: providerFee + margin, providerFee, margin };
      }
    }
  } catch {
    // Keep legacy deployments running until the startup migration is applied.
  }

  const providerFee = FEE_TABLE[country as Country]?.[operator as Operator]?.[type]?.rate;
  if (providerFee === undefined) return undefined;
  const margin = await getDefaultMargin();
  return { total: providerFee + margin, providerFee, margin };
}
