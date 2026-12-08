import assert from "node:assert/strict";
import { test } from "node:test";
import { getRegistrationCountries } from "./registration-countries";

test("registration options include every country in the ISO dataset once", () => {
  const countries = getRegistrationCountries("fr");
  const codes = countries.map((country) => country.code);

  assert.equal(countries.length, 250);
  assert.equal(new Set(codes).size, countries.length);
  for (const code of ["AF", "BR", "CM", "DE", "FR", "JP", "US", "ZA"]) {
    assert.ok(codes.includes(code), `${code} should be selectable at registration`);
  }
});

test("country names follow the selected language and include phone prefixes", () => {
  const frenchCountries = getRegistrationCountries("fr");
  const englishCountries = getRegistrationCountries("en");
  const germanyFr = frenchCountries.find((country) => country.code === "DE");
  const germanyEn = englishCountries.find((country) => country.code === "DE");
  const cameroon = frenchCountries.find((country) => country.code === "CM");

  assert.equal(germanyFr?.name, "Allemagne");
  assert.equal(germanyEn?.name, "Germany");
  assert.equal(cameroon?.dialCode, "+237");
});
