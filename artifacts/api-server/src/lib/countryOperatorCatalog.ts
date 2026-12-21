import { z } from "zod";

const countryOperatorSchema = z.object({
  code: z.string().min(2).max(30),
  name: z.string().min(1).max(120),
  sortOrder: z.coerce.number().int().nonnegative(),
});

const countryRowSchema = z.object({
  code: z.string().length(2),
  name: z.string().min(1).max(120),
  flag: z.string().min(1).max(16),
  dialCode: z.string().min(2).max(8),
  currency: z.string().min(3).max(8),
  minAmount: z.coerce.number().nonnegative(),
  sortOrder: z.coerce.number().int().nonnegative(),
  operators: z.array(countryOperatorSchema),
});

export type CountryOperatorCatalogEntry = z.infer<typeof countryRowSchema>;
export type CountryOperatorCatalogRow = {
  code: unknown;
  name: unknown;
  flag: unknown;
  dialCode: unknown;
  currency: unknown;
  minAmount: unknown;
  sortOrder: unknown;
  operators: unknown;
};

export function normalizeCountryOperatorCatalog(
  rows: CountryOperatorCatalogRow[],
): CountryOperatorCatalogEntry[] {
  if (rows.length === 0) {
    throw new Error("COUNTRY_OPERATOR_CATALOG_EMPTY");
  }

  return rows.map((row) => {
    const operators =
      typeof row.operators === "string" ? JSON.parse(row.operators) : row.operators;

    const country = countryRowSchema.parse({
      ...row,
      operators: z.array(countryOperatorSchema).parse(operators),
    });
    return {
      ...country,
      operators: [...country.operators].sort((a, b) => a.sortOrder - b.sortOrder),
    };
  });
}
