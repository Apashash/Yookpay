import { pgQuery } from "@workspace/db";
import { FEE_TABLE, type Country, type Operator } from "../services/feeService";
import { getDefaultMargin } from "./marginCache";

export type MobileMoneyTransactionType = "DEPOSIT" | "WITHDRAWAL";

export interface OperatorFeeBreakdown {
  total: number;
  providerFee: number;
  margin: number;
}

/** Operators remain enabled by default until an admin explicitly switches one off. */
export async function isGlobalOperatorEnabled(country: string, operator: string): Promise<boolean> {
  try {
    const result = await pgQuery<{ active: string | number }>(
      `SELECT active FROM global_operator_status
       WHERE country = $1 AND operator = $2
       LIMIT 1`,
      [country.toUpperCase(), operator.toUpperCase()],
    );
    if (result.rows.length > 0) return Number(result.rows[0].active) !== 0;
  } catch {
    // Keep existing operators available if the status migration has not yet run.
  }
  return true;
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
      `SELECT
         COALESCE(
           CASE WHEN $3 = 'DEPOSIT' THEN provider_fee_deposit ELSE provider_fee_withdrawal END,
           provider_fee
         ) AS provider_fee,
         COALESCE(
           CASE WHEN $3 = 'DEPOSIT' THEN yook_margin_deposit ELSE yook_margin_withdrawal END,
           yook_margin
         ) AS yook_margin
       FROM global_operator_fees
       WHERE country = $1 AND operator = $2
       LIMIT 1`,
      [country.toUpperCase(), operator.toUpperCase(), type],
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
