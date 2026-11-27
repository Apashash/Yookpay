export const COUNTRIES = [
  { code: "BJ", name: "Bénin",            flag: "🇧🇯", dialCode: "+229", currency: "XOF", operators: ["MTN", "MOOV", "CELTIIS", "CORIS"],       minAmount: 50 },
  { code: "BF", name: "Burkina Faso",      flag: "🇧🇫", dialCode: "+226", currency: "XOF", operators: ["ORANGE", "MOOV", "CORIS"],                minAmount: 50 },
  { code: "CM", name: "Cameroun",          flag: "🇨🇲", dialCode: "+237", currency: "XAF", operators: ["MTN", "ORANGE"],                          minAmount: 50 },
  { code: "CD", name: "Congo (RDC)",       flag: "🇨🇩", dialCode: "+243", currency: "CDF", operators: ["VODACOM", "AIRTEL", "ORANGE", "AFRICELL", "MTN", "MPESA", "AFRIMONEY"], minAmount: 50 },
  { code: "CG", name: "Congo-Brazzaville", flag: "🇨🇬", dialCode: "+242", currency: "XAF", operators: ["MTN", "AIRTEL"],                          minAmount: 50 },
  { code: "CI", name: "Côte d'Ivoire",     flag: "🇨🇮", dialCode: "+225", currency: "XOF", operators: ["MTN", "ORANGE", "MOOV", "WAVE"],           minAmount: 50 },
  { code: "GA", name: "Gabon",             flag: "🇬🇦", dialCode: "+241", currency: "XAF", operators: ["AIRTEL", "MTN"],                          minAmount: 50 },
  { code: "GM", name: "Gambie",            flag: "🇬🇲", dialCode: "+220", currency: "GMD", operators: ["AFRICELL", "QMONEY", "AFRIMONEY", "WAVE"], minAmount: 50 },
  { code: "GH", name: "Ghana",              flag: "🇬🇭", dialCode: "+233", currency: "GHS", operators: ["MTN", "AIRTEL", "VODAFONE", "TELECEL"],  minAmount: 50 },
  { code: "GN", name: "Guinée Conakry",    flag: "🇬🇳", dialCode: "+224", currency: "GNF", operators: ["MTN", "ORANGE", "CELLCOM", "AIRTEL"],    minAmount: 50 },
  { code: "KE", name: "Kenya",              flag: "🇰🇪", dialCode: "+254", currency: "KES", operators: ["AIRTEL", "MPESA", "TKASH"],             minAmount: 50 },
  { code: "ML", name: "Mali",              flag: "🇲🇱", dialCode: "+223", currency: "XOF", operators: ["ORANGE", "MOOV", "WAVE"],                 minAmount: 50 },
  { code: "MZ", name: "Mozambique",         flag: "🇲🇿", dialCode: "+258", currency: "MZN", operators: ["MPESA", "EMOLA"],                        minAmount: 50 },
  { code: "NE", name: "Niger",             flag: "🇳🇪", dialCode: "+227", currency: "XOF", operators: ["AIRTEL", "MOOV"],                        minAmount: 50 },
  { code: "NG", name: "Nigeria",            flag: "🇳🇬", dialCode: "+234", currency: "NGN", operators: ["BANK_TRANSFER"],                        minAmount: 100 },
  { code: "RW", name: "Rwanda",             flag: "🇷🇼", dialCode: "+250", currency: "RWF", operators: ["MTN", "AIRTEL"],                         minAmount: 50 },
  { code: "SN", name: "Sénégal",           flag: "🇸🇳", dialCode: "+221", currency: "XOF", operators: ["ORANGE", "FREE", "WAVE", "YAS", "MIX"], minAmount: 50 },
  { code: "SL", name: "Sierra Leone",       flag: "🇸🇱", dialCode: "+232", currency: "XAF", operators: ["ORANGE", "AFRICELL"],                     minAmount: 50 },
  { code: "TG", name: "Togo",              flag: "🇹🇬", dialCode: "+228", currency: "XOF", operators: ["TOGOCEL", "MOOV", "TMONEY", "TOGOCOM", "CELTIIS"], minAmount: 50 },
  { code: "TZ", name: "Tanzanie",           flag: "🇹🇿", dialCode: "+255", currency: "TZS", operators: ["AIRTEL", "MPESA", "TTCL", "TIGO_PESA", "EZY_PESA", "HALO_PESA", "VOD", "TIGO"], minAmount: 50 },
  { code: "UG", name: "Ouganda",             flag: "🇺🇬", dialCode: "+256", currency: "UGX", operators: ["MTN", "AIRTEL"],                         minAmount: 50 },
  { code: "ZM", name: "Zambie",             flag: "🇿🇲", dialCode: "+260", currency: "ZMW", operators: ["MTN", "AIRTEL", "ZAMTEL"],                minAmount: 50 },
] as const;

export const CARD_ONLY_COUNTRIES = [
  { code: "NG", name: "Nigeria",      flag: "🇳🇬", dialCode: "+234", currency: "NGN", operators: [], minAmount: 100 },
  { code: "US", name: "États-Unis",   flag: "🇺🇸", dialCode: "+1",   currency: "USD", operators: [], minAmount: 100 },
  { code: "FR", name: "France",       flag: "🇫🇷", dialCode: "+33",  currency: "EUR", operators: [], minAmount: 100 },
  { code: "GB", name: "Royaume-Uni",  flag: "🇬🇧", dialCode: "+44",  currency: "GBP", operators: [], minAmount: 100 },
  { code: "CA", name: "Canada",       flag: "🇨🇦", dialCode: "+1",   currency: "CAD", operators: [], minAmount: 100 },
] as const;

export const PAYMENT_LINK_COUNTRIES = [
  ...COUNTRIES,
  ...CARD_ONLY_COUNTRIES.filter((cardCountry) => !COUNTRIES.some((country) => country.code === cardCountry.code)),
] as const;
export const CARD_PAYMENT_COUNTRIES = [
  ...CARD_ONLY_COUNTRIES,
  ...COUNTRIES.filter((country) => country.currency === "XAF"),
] as const;

export type CountryCode = typeof COUNTRIES[number]["code"];
export type PaymentLinkCountryOption = typeof PAYMENT_LINK_COUNTRIES[number];
export type CountryPickerOption = {
  code: string;
  name: string;
  flag?: string;
  dialCode?: string;
  currency?: string;
  extraLabel?: string;
};

export function filterCountryOptions<T extends CountryPickerOption>(
  countries: readonly T[],
  search: string,
): T[] {
  const query = search.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  if (!query) return [...countries];

  const digits = query.replace(/\D/g, "");
  return countries.filter((country) => {
    const searchable = `${country.name} ${country.code} ${country.dialCode ?? ""} ${country.currency ?? ""}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    return searchable.includes(query) || (digits.length > 0 && (country.dialCode ?? "").replace(/\D/g, "").includes(digits));
  });
}

export const OPERATOR_LABELS: Record<string, string> = {
  MTN:      "MTN Mobile Money",
  ORANGE:   "Orange Money",
  MOOV:     "Moov Money",
  WAVE:     "Wave",
  AIRTEL:   "Airtel Money",
  VODACOM:  "M-Pesa (Vodacom)",
  AFRICELL: "Africell Money",
  AFRIMONEY: "Afrimoney",
  QMONEY:   "QMoney",
  YAS:      "Yas",
  MIX:      "Mix",
  CELLCOM:  "Cellcom Money",
  CELTIIS:  "Celtiis",
  CORIS:    "Coris Money",
  EMOLA:    "e-Mola",
  FREE:     "Free Money",
  TOGOCEL:  "T-Money (Togocel)",
  MPESA:    "M-Pesa",
  TKASH:    "T-Kash",
  TTCL:     "TTCL Pesa",
  TIGO_PESA:"Tigo Pesa",
  EZY_PESA: "Ezy Pesa",
  HALO_PESA:"Halo Pesa",
  VODAFONE: "Vodafone Cash",
  TELECEL:  "Telecel Cash",
  TMONEY:   "T-Money",
  TOGOCOM:  "Togocom",
  TIGO:     "Tigo Pesa",
  VOD:      "Vodacom Money",
  BANK_TRANSFER: "Virement bancaire",
  TOUCHCASH: "TouchCash",
  SWYCHPE:  "SwychPe",
  ZAMTEL:   "Zamtel Money",
};

export function getCountry(code: string) {
  return COUNTRIES.find((c) => c.code === code);
}

/**
 * Normalize a phone number for provider flows that use a local number:
 * PixPay expects LOCAL format with leading 0 (e.g. "0595857098" for CI)
 * - strips non-digit chars and spaces
 * - if number already starts with 0 → keep as-is
 * - if number was entered without leading 0 (e.g. "595857098") → add it back
 * - if number starts with country dial code digits → strip them and add local 0
 * Example: CI "+225", "0595857098" → "0595857098" (unchanged, correct for PixPay)
 * Example: CI "+225", "225595857098" → "0595857098"
 */
export function normalizePhone(phone: string, countryCode: string): string {
  const country = COUNTRIES.find((c) => c.code === countryCode);
  const dialDigits = country?.dialCode.replace("+", "") ?? "";
  const digits = phone.replace(/\D/g, "");
  // If already has country code prefix, strip it and add leading 0
  if (dialDigits && digits.startsWith(dialDigits)) {
    return "0" + digits.slice(dialDigits.length);
  }
  // If starts with 0 already, return as-is
  if (digits.startsWith("0")) return digits;
  // Otherwise prepend 0
  return "0" + digits;
}
