import { all } from "country-codes-list";
import type { Language } from "@/components/language-provider";
import type { CountryPickerOption } from "@/lib/countries";

const countryData = all();

export function getRegistrationCountries(language: Language): CountryPickerOption[] {
  const displayNames = new Intl.DisplayNames([language], { type: "region" });

  return countryData
    .map((country) => {
      const localizedName = displayNames.of(country.countryCode);
      return {
        code: country.countryCode,
        name: localizedName && localizedName !== country.countryCode
          ? localizedName
          : country.countryNameEn,
        flag: country.flag,
        dialCode: country.countryCallingCode
          ? `+${country.countryCallingCode}`
          : undefined,
      };
    })
    .sort((first, second) => first.name.localeCompare(second.name, language, { sensitivity: "base" }));
}
