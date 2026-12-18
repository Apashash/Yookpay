import { resolvePaymentProvider, type PaymentProvider } from "./merchantApiContract";

export function resolveProviderPreference(
  userProvider: string | null | undefined,
  globalProvider: string | null | undefined,
  environmentFallback?: string,
): PaymentProvider {
  return resolvePaymentProvider(userProvider ?? globalProvider, environmentFallback);
}
