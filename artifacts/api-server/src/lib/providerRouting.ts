import { pgQuery } from "@workspace/db";
import { resolvePaymentProvider, type PaymentProvider } from "./merchantApiContract";

export type PaymentOperation = "DEPOSIT" | "WITHDRAWAL";

export async function getConfiguredProviderForRoute(
  country: string,
  operator: string,
  type: PaymentOperation,
  userId?: number | null,
): Promise<PaymentProvider> {
  if (userId != null) {
    try {
      const result = await pgQuery<{
        provider_deposit: string | null;
        provider_withdrawal: string | null;
      }>(
        `SELECT provider_deposit, provider_withdrawal
         FROM user_operator_fees
         WHERE user_id = $1 AND country = $2 AND operator = $3
         LIMIT 1`,
        [userId, country.toUpperCase(), operator.toUpperCase()],
      );
      const row = result.rows[0];
      const userProvider = type === "DEPOSIT"
        ? row?.provider_deposit
        : row?.provider_withdrawal;
      if (userProvider) return resolvePaymentProvider(userProvider, undefined);
    } catch {
      // Older databases without the nullable override columns continue to use the shared route.
    }
  }

  try {
    const result = await pgQuery<{ provider: string }>(
      `SELECT provider
       FROM payment_provider_config
       WHERE country = $1 AND operator = $2 AND type = $3
       LIMIT 1`,
      [country.toUpperCase(), operator.toUpperCase(), type],
    );
    return resolvePaymentProvider(result.rows[0]?.provider, process.env["PAYMENT_PROVIDER"]);
  } catch {
    return resolvePaymentProvider(undefined, process.env["PAYMENT_PROVIDER"]);
  }
}
