import { resolvePaymentProvider, type PaymentProvider } from "./merchantApiContract";

export function resolveProviderPreference(
  userProvider: string | null | undefined,
  globalProvider: string | null | undefined,
  environmentFallback?: string,
): PaymentProvider {
  return resolvePaymentProvider(userProvider ?? globalProvider, environmentFallback);
}

export function shouldUseAfribapayCatalogRoute(
  globalProvider: string | null | undefined,
  userProvider: string | null | undefined,
  routeSupportsOperation: boolean,
): boolean {
  if (!routeSupportsOperation) return false;
  const selectedProvider = userProvider ?? globalProvider;
  return selectedProvider
    ? selectedProvider.toUpperCase() === "AFRIBAPAY"
    : true;
}
