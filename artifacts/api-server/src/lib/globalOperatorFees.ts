import { pgQuery } from "@workspace/db";
import { FEE_TABLE, type Country, type Operator } from "../services/feeService";
import { getConfiguredProviderForRoute } from "./providerRouting";
import type { PaymentProvider } from "./merchantApiContract";
import { getDefaultMargin } from "./marginCache";

export type MobileMoneyTransactionType = "DEPOSIT" | "WITHDRAWAL";
export const PAYMENT_PROVIDERS: readonly PaymentProvider[] = [
  "PIXPAY",
  "MAVIANCE",
  "PAWAPAY",
  "ACCOUNTPE",
  "PAYDUNYA",
  "MESOMB",
  "AFRIBAPAY",
];

export interface OperatorFeeBreakdown {
  total: number;
  providerFee: number;
  margin: number;
}

export type ProviderFeeRates = Record<PaymentProvider, number>;

export interface GlobalProviderFeeConfiguration {
  provider: PaymentProvider;
  providerFees: ProviderFeeRates;
  margin: number;
}

export function resolveProviderFeeRate({
  provider,
  defaultProvider,
  savedProviderFee,
  legacyProviderFee,
  fallbackProviderFee,
}: {
  provider: PaymentProvider;
  defaultProvider: PaymentProvider;
  savedProviderFee: number | undefined;
  legacyProviderFee: number | undefined;
  fallbackProviderFee: number;
}): number {
  if (savedProviderFee !== undefined && Number.isFinite(savedProviderFee)) {
    return savedProviderFee;
  }
  if (provider === defaultProvider && legacyProviderFee !== undefined && Number.isFinite(legacyProviderFee)) {
    return legacyProviderFee;
  }
  return fallbackProviderFee;
}

/**
 * Returns each provider's saved fee for one country/operator/operation.
 * The legacy route fee is kept only for the currently selected global provider;
 * other providers start from the country/operator default until configured.
 */
export async function getGlobalProviderFeeConfiguration(
  country: string,
  operator: string,
  type: MobileMoneyTransactionType,
): Promise<GlobalProviderFeeConfiguration | undefined> {
  const normalizedCountry = country.toUpperCase();
  const normalizedOperator = operator.toUpperCase();
  const routeDefault = FEE_TABLE[normalizedCountry as Country]?.[normalizedOperator as Operator]?.[type]?.rate;
  if (routeDefault === undefined) return undefined;

  const [defaultProvider, legacyRows, providerRows] = await Promise.all([
    getConfiguredProviderForRoute(normalizedCountry, normalizedOperator, type),
    pgQuery<{ provider_fee: string; yook_margin: string }>(
      `SELECT COALESCE(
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
      [normalizedCountry, normalizedOperator, type],
    ).catch(() => ({ rows: [] as { provider_fee: string; yook_margin: string }[] })),
    pgQuery<{ provider: string; provider_fee: string }>(
      `SELECT provider, provider_fee
       FROM global_provider_fees
       WHERE country = $1 AND operator = $2 AND transaction_type = $3`,
      [normalizedCountry, normalizedOperator, type],
    ).catch(() => ({ rows: [] as { provider: string; provider_fee: string }[] })),
  ]);

  const savedRates = new Map(
    providerRows.rows.map((row) => [row.provider.toUpperCase(), Number(row.provider_fee)]),
  );
  const legacyProviderFee = legacyRows.rows[0]
    ? Number(legacyRows.rows[0].provider_fee)
    : undefined;
  const providerFees = Object.fromEntries(
    PAYMENT_PROVIDERS.map((provider) => [
      provider,
      resolveProviderFeeRate({
        provider,
        defaultProvider,
        savedProviderFee: savedRates.get(provider),
        legacyProviderFee,
        fallbackProviderFee: routeDefault,
      }),
    ]),
  ) as ProviderFeeRates;
  const savedMargin = legacyRows.rows[0]
    ? Number(legacyRows.rows[0].yook_margin)
    : Number.NaN;

  return {
    provider: defaultProvider,
    providerFees,
    margin: Number.isFinite(savedMargin) ? savedMargin : await getDefaultMargin(),
  };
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
  provider?: PaymentProvider,
): Promise<OperatorFeeBreakdown | undefined> {
  const configuration = await getGlobalProviderFeeConfiguration(country, operator, type);
  if (!configuration) return undefined;
  const selectedProvider = provider ?? configuration.provider;
  const providerFee = configuration.providerFees[selectedProvider];
  const margin = configuration.margin;
  return { total: providerFee + margin, providerFee, margin };
}
