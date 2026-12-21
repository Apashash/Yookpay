import { useQuery } from "@tanstack/react-query";
import { customFetch } from "@workspace/api-client-react";
import type { CountryPickerOption } from "@/lib/countries";

export type CountryCatalogOperator = {
  code: string;
  name: string;
  sortOrder: number;
};

export type CountryCatalogCountry = CountryPickerOption & {
  dialCode: string;
  currency: string;
  minAmount: number;
  sortOrder: number;
  operators: CountryCatalogOperator[];
};

export type CountryOperatorCatalogResponse = {
  countries: CountryCatalogCountry[];
};

export const COUNTRY_OPERATOR_CATALOG_QUERY_KEY = ["country-operator-catalog"] as const;

export function useCountryOperatorCatalog(enabled = true) {
  return useQuery<CountryOperatorCatalogResponse>({
    queryKey: COUNTRY_OPERATOR_CATALOG_QUERY_KEY,
    queryFn: () => customFetch<CountryOperatorCatalogResponse>("/api/services/country-operator-catalog"),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 1,
    enabled,
  });
}
