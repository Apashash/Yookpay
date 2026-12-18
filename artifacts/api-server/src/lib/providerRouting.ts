import { pgQuery } from "@workspace/db";
import { type PaymentProvider } from "./merchantApiContract";
import { resolveProviderPreference } from "./providerPreference";

export type PaymentOperation = "DEPOSIT" | "WITHDRAWAL";

export async function getConfiguredProviderForRoute(
  country: string,
  operator: string,
  type: PaymentOperation,
  userId?: number | null,
): Promise<PaymentProvider> {
  if (userId != null) {
    const result = await pgQuery<{
      provider: string;
    }>(
      `SELECT provider
       FROM user_operator_provider_overrides
       WHERE user_id = $1 AND country = $2 AND operator = $3 AND type = $4
       LIMIT 1`,
      [userId, country.toUpperCase(), operator.toUpperCase(), type],
    );
    const userProvider = result.rows[0]?.provider;
    if (userProvider) return resolveProviderPreference(userProvider, undefined);
  }

  try {
    const result = await pgQuery<{ provider: string }>(
      `SELECT provider
       FROM payment_provider_config
       WHERE country = $1 AND operator = $2 AND type = $3
       LIMIT 1`,
      [country.toUpperCase(), operator.toUpperCase(), type],
    );
    return resolveProviderPreference(undefined, result.rows[0]?.provider, process.env["PAYMENT_PROVIDER"]);
  } catch {
    return resolveProviderPreference(undefined, undefined, process.env["PAYMENT_PROVIDER"]);
  }
}
