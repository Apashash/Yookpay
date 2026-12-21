import assert from "node:assert/strict";
import test from "node:test";
import { normalizeCountryOperatorCatalog } from "./countryOperatorCatalog.js";

test("normalizes JSON operator data and orders catalogue fields from database rows", () => {
  const countries = normalizeCountryOperatorCatalog([
    {
      code: "CM",
      name: "Cameroun",
      flag: "🇨🇲",
      dialCode: "+237",
      currency: "XAF",
      minAmount: "50",
      sortOrder: "2",
      operators: JSON.stringify([
        { code: "ORANGE", name: "Orange Money", sortOrder: 1 },
        { code: "MTN", name: "MTN Mobile Money", sortOrder: 0 },
      ]),
    },
  ]);

  assert.deepEqual(countries, [
    {
      code: "CM",
      name: "Cameroun",
      flag: "🇨🇲",
      dialCode: "+237",
      currency: "XAF",
      minAmount: 50,
      sortOrder: 2,
      operators: [
        { code: "MTN", name: "MTN Mobile Money", sortOrder: 0 },
        { code: "ORANGE", name: "Orange Money", sortOrder: 1 },
      ],
    },
  ]);
});

test("rejects malformed operator catalogue JSON instead of returning incomplete options", () => {
  assert.throws(() =>
    normalizeCountryOperatorCatalog([
      {
        code: "CM",
        name: "Cameroun",
        flag: "🇨🇲",
        dialCode: "+237",
        currency: "XAF",
        minAmount: 50,
        sortOrder: 2,
        operators: "{invalid-json",
      },
    ]),
  );
});

test("rejects an empty database catalogue", () => {
  assert.throws(
    () => normalizeCountryOperatorCatalog([]),
    /COUNTRY_OPERATOR_CATALOG_EMPTY/,
  );
});
