import { pgQuery } from "@workspace/db";
import { type PaymentProvider } from "./merchantApiContract";
import { resolveProviderPreference } from "./providerPreference";
import { CURRENCY_MAP, type Country } from "../services/feeService";
import { getAfribapayRouteCatalog, isAfribapayConfigured } from "./afribapay";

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

  let configuredProvider: string | undefined;
  try {
    const result = await pgQuery<{ provider: string }>(
      `SELECT provider
       FROM payment_provider_config
       WHERE country = $1 AND operator = $2 AND type = $3
       LIMIT 1`,
      [country.toUpperCase(), operator.toUpperCase(), type],
    );
    configuredProvider = result.rows[0]?.provider;
  } catch {
    return resolveProviderPreference(undefined, undefined, process.env["PAYMENT_PROVIDER"]);
  }

  if (configuredProvider) {
    return resolveProviderPreference(undefined, configuredProvider, process.env["PAYMENT_PROVIDER"]);
  }

  if (isAfribapayConfigured()) {
    const catalog = await getAfribapayRouteCatalog(
      (routeCountry) => CURRENCY_MAP[routeCountry as Country],
    );
    const route = catalog.find(
      (entry) =>
        entry.country === country.toUpperCase() &&
        entry.operator === operator.toUpperCase(),
    );
    if (route) {
      const supported = type === "DEPOSIT" ? route.supportsPayin : route.supportsPayout;
      if (!supported) {
        throw new Error(`Afribapay does not support ${type} for ${country}/${operator}.`);
      }
      if (!isAfribapayConfigured(type)) {
        throw new Error(`Afribapay ${type.toLowerCase()} is not configured.`);
      }
      return "AFRIBAPAY";
    }
  }

  return resolveProviderPreference(undefined, undefined, process.env["PAYMENT_PROVIDER"]);
}
