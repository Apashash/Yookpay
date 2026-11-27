export type PixPayDocumentedFlow = "DIRECT" | "OTP" | "REDIRECT" | "TWO_STEP";
export type PixPayOperation = "DEPOSIT" | "WITHDRAWAL";

export interface PixPayDocumentedOperator {
  operator: string;
  flow?: PixPayDocumentedFlow;
  testServiceIdDeposit?: number;
  testServiceIdWithdrawal?: number;
  dashboardServiceIdDeposit?: number;
  dashboardServiceIdWithdrawal?: number;
}

export interface PixPayDocumentedCountry {
  country: string;
  currency: string;
  operators: readonly PixPayDocumentedOperator[];
}

/**
 * Public PixPay documentation catalog. These IDs are the documentation's
 * testServiceIdPayout/testServiceIdPayin values, not merchant production IDs.
 * Payout/cashout is YookPay deposit; payin/cashin is YookPay withdrawal.
 * dashboardServiceId values come from the account owner's dashboard and are
 * only offered as inactive admin defaults; runtime routing still uses DB mappings.
 */
export const PIXPAY_DOCUMENTED_CATALOG: readonly PixPayDocumentedCountry[] = [
  {
    country: "CI", currency: "XOF", operators: [
      { operator: "ORANGE", flow: "REDIRECT", testServiceIdDeposit: 1000, testServiceIdWithdrawal: 1001, dashboardServiceIdDeposit: 1, dashboardServiceIdWithdrawal: 2 },
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1002, testServiceIdWithdrawal: 1003, dashboardServiceIdDeposit: 5, dashboardServiceIdWithdrawal: 6 },
      { operator: "MOOV", flow: "DIRECT", testServiceIdDeposit: 1004, testServiceIdWithdrawal: 1005, dashboardServiceIdDeposit: 3, dashboardServiceIdWithdrawal: 4 },
      { operator: "WAVE", flow: "REDIRECT", testServiceIdDeposit: 1006, testServiceIdWithdrawal: 1007, dashboardServiceIdDeposit: 7, dashboardServiceIdWithdrawal: 8 },
    ],
  },
  {
    country: "SN", currency: "XOF", operators: [
      { operator: "WAVE", flow: "REDIRECT", testServiceIdDeposit: 1008, testServiceIdWithdrawal: 1009, dashboardServiceIdDeposit: 211, dashboardServiceIdWithdrawal: 210 },
      { operator: "ORANGE", flow: "DIRECT", testServiceIdDeposit: 1010, testServiceIdWithdrawal: 1011, dashboardServiceIdDeposit: 213, dashboardServiceIdWithdrawal: 214 },
      { operator: "YAS", flow: "DIRECT", testServiceIdDeposit: 1012, testServiceIdWithdrawal: 1013 },
      // The dashboard's MIX route uses the YAS flow the user directed us to inspect.
      { operator: "MIX", flow: "DIRECT", dashboardServiceIdDeposit: 341, dashboardServiceIdWithdrawal: 340 },
    ],
  },
  {
    country: "ML", currency: "XOF", operators: [
      { operator: "MOOV", flow: "DIRECT", testServiceIdDeposit: 1014, testServiceIdWithdrawal: 1015 },
      { operator: "ORANGE", flow: "DIRECT", testServiceIdDeposit: 1016, testServiceIdWithdrawal: 1017 },
      { operator: "WAVE", flow: "REDIRECT", testServiceIdDeposit: 1008, testServiceIdWithdrawal: 1009 },
    ],
  },
  {
    country: "CD", currency: "CDF", operators: [
      { operator: "MPESA", flow: "DIRECT", testServiceIdDeposit: 1018, testServiceIdWithdrawal: 1019, dashboardServiceIdDeposit: 343, dashboardServiceIdWithdrawal: 342 },
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1020, testServiceIdWithdrawal: 1021, dashboardServiceIdDeposit: 345, dashboardServiceIdWithdrawal: 344 },
      { operator: "AFRIMONEY", flow: "DIRECT", testServiceIdDeposit: 1022, testServiceIdWithdrawal: 1023, dashboardServiceIdDeposit: 349, dashboardServiceIdWithdrawal: 348 },
      { operator: "ORANGE", flow: "DIRECT", testServiceIdDeposit: 1016, testServiceIdWithdrawal: 1017, dashboardServiceIdDeposit: 347, dashboardServiceIdWithdrawal: 346 },
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1002, testServiceIdWithdrawal: 1003 },
    ],
  },
  {
    country: "CM", currency: "XAF", operators: [
      { operator: "ORANGE", flow: "DIRECT", testServiceIdDeposit: 1024, testServiceIdWithdrawal: 1025, dashboardServiceIdDeposit: 337, dashboardServiceIdWithdrawal: 336 },
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1026, testServiceIdWithdrawal: 1027, dashboardServiceIdDeposit: 339, dashboardServiceIdWithdrawal: 338 },
    ],
  },
  {
    country: "BF", currency: "XOF", operators: [
      { operator: "ORANGE", flow: "OTP", testServiceIdDeposit: 1028, testServiceIdWithdrawal: 1029, dashboardServiceIdDeposit: 241, dashboardServiceIdWithdrawal: 240 },
      { operator: "MOOV", flow: "DIRECT", testServiceIdDeposit: 1030, testServiceIdWithdrawal: 1031, dashboardServiceIdDeposit: 239, dashboardServiceIdWithdrawal: 238 },
      { operator: "CORIS", flow: "DIRECT", testServiceIdDeposit: 1030, testServiceIdWithdrawal: 1031 },
    ],
  },
  {
    country: "GN", currency: "GNF", operators: [
      { operator: "ORANGE", flow: "DIRECT", testServiceIdDeposit: 1032, testServiceIdWithdrawal: 1033 },
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1034, testServiceIdWithdrawal: 1035 },
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1020, testServiceIdWithdrawal: 1021 },
    ],
  },
  {
    country: "GA", currency: "XAF", operators: [
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1036, testServiceIdWithdrawal: 1037 },
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1034, testServiceIdWithdrawal: 1035 },
    ],
  },
  {
    country: "BJ", currency: "XOF", operators: [
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1038, testServiceIdWithdrawal: 1039 },
      { operator: "MOOV", flow: "DIRECT", testServiceIdDeposit: 1040, testServiceIdWithdrawal: 1041 },
      { operator: "CELTIIS", flow: "DIRECT", testServiceIdDeposit: 1044, testServiceIdWithdrawal: 1045 },
      { operator: "CORIS", flow: "DIRECT", testServiceIdDeposit: 1030, testServiceIdWithdrawal: 1031 },
    ],
  },
  {
    country: "TG", currency: "XOF", operators: [
      { operator: "MOOV", flow: "DIRECT", testServiceIdDeposit: 1042, testServiceIdWithdrawal: 1043 },
      { operator: "TMONEY", flow: "DIRECT", testServiceIdDeposit: 1044, testServiceIdWithdrawal: 1045 },
      { operator: "TOGOCEL", flow: "DIRECT", testServiceIdDeposit: 1044, testServiceIdWithdrawal: 1045 },
      { operator: "TOGOCOM", flow: "DIRECT", testServiceIdDeposit: 1044, testServiceIdWithdrawal: 1045 },
      { operator: "CELTIIS", flow: "DIRECT", testServiceIdDeposit: 1044, testServiceIdWithdrawal: 1045 },
    ],
  },
  {
    country: "GM", currency: "GMD", operators: [
      { operator: "QMONEY", flow: "TWO_STEP", testServiceIdDeposit: 1046, testServiceIdWithdrawal: 1047 },
      { operator: "AFRIMONEY", flow: "DIRECT", testServiceIdDeposit: 1048, testServiceIdWithdrawal: 1049 },
      { operator: "WAVE", flow: "REDIRECT", testServiceIdDeposit: 1050, testServiceIdWithdrawal: 1051 },
    ],
  },
  {
    country: "SL", currency: "XAF", operators: [
      { operator: "ORANGE", flow: "TWO_STEP", testServiceIdDeposit: 1052, testServiceIdWithdrawal: 1053 },
      { operator: "AFRICELL", flow: "DIRECT", testServiceIdDeposit: 1054, testServiceIdWithdrawal: 1055 },
    ],
  },
  {
    country: "MZ", currency: "MZN", operators: [
      { operator: "MPESA", flow: "DIRECT", testServiceIdDeposit: 1056, testServiceIdWithdrawal: 1057 },
      { operator: "EMOLA", flow: "DIRECT", testServiceIdDeposit: 1058, testServiceIdWithdrawal: 1059 },
    ],
  },
  {
    country: "NE", currency: "XOF", operators: [
      { operator: "MOOV", flow: "DIRECT", testServiceIdDeposit: 1060, testServiceIdWithdrawal: 1061 },
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1062, testServiceIdWithdrawal: 1063 },
    ],
  },
  {
    country: "GH", currency: "GHS", operators: [
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1038, testServiceIdWithdrawal: 1039 },
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1062, testServiceIdWithdrawal: 1063 },
      { operator: "TELECEL", flow: "DIRECT", testServiceIdDeposit: 1062, testServiceIdWithdrawal: 1063 },
    ],
  },
  {
    country: "UG", currency: "UGX", operators: [
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1038, testServiceIdWithdrawal: 1039 },
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1062, testServiceIdWithdrawal: 1063 },
    ],
  },
  {
    country: "ZM", currency: "ZMW", operators: [
      { operator: "MTN", flow: "DIRECT", testServiceIdDeposit: 1038, testServiceIdWithdrawal: 1039 },
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1062, testServiceIdWithdrawal: 1063 },
      { operator: "ZAMTEL", flow: "DIRECT", testServiceIdDeposit: 1062, testServiceIdWithdrawal: 1063 },
    ],
  },
  {
    country: "KE", currency: "KES", operators: [
      { operator: "MPESA", flow: "DIRECT", testServiceIdDeposit: 1056, testServiceIdWithdrawal: 1057 },
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1062, testServiceIdWithdrawal: 1063 },
    ],
  },
  {
    country: "TZ", currency: "TZS", operators: [
      { operator: "VOD", flow: "DIRECT", testServiceIdDeposit: 1064, testServiceIdWithdrawal: 1065 },
      { operator: "AIRTEL", flow: "DIRECT", testServiceIdDeposit: 1066, testServiceIdWithdrawal: 1067 },
      { operator: "TIGO", flow: "DIRECT", testServiceIdDeposit: 1068, testServiceIdWithdrawal: 1069 },
    ],
  },
];

export function getPixPayDocumentedRoute(country: string, operator: string) {
  return PIXPAY_DOCUMENTED_CATALOG
    .find((entry) => entry.country === country.toUpperCase())
    ?.operators.find((entry) => entry.operator === operator.toUpperCase()) ?? null;
}

export function getPixPayDocumentedServiceId(
  country: string,
  operator: string,
  type: PixPayOperation,
): number | null {
  const route = getPixPayDocumentedRoute(country, operator);
  if (!route) return null;
  const serviceId = type === "DEPOSIT" ? route.testServiceIdDeposit : route.testServiceIdWithdrawal;
  return serviceId ?? null;
}

export function isPixPayDocumentedRouteImplemented(
  country: string,
  operator: string,
  type: PixPayOperation,
): boolean {
  const route = getPixPayDocumentedRoute(country, operator);
  if (!route) return true;
  if (!route.flow) return false;
  if (route.flow !== "TWO_STEP") return true;

  // The only documented confirmation endpoint currently wired into YookPay is
  // PixPay's QMoney cashout confirmation (a customer deposit).
  return country.toUpperCase() === "GM" &&
    operator.toUpperCase() === "QMONEY" &&
    type === "DEPOSIT";
}
