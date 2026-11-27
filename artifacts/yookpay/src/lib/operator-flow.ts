export type OperatorFlow = "STANDARD" | "OTP" | "WAVE" | "QMONEY" | "REDIRECT" | "TWO_STEP";

const documentedFlows: Record<string, Record<string, OperatorFlow>> = {
  CI: { ORANGE: "REDIRECT", WAVE: "WAVE" },
  SN: { ORANGE: "STANDARD", WAVE: "WAVE", YAS: "STANDARD", MIX: "STANDARD" },
  ML: { ORANGE: "STANDARD", WAVE: "WAVE" },
  CM: { ORANGE: "STANDARD" },
  CD: { ORANGE: "STANDARD" },
  GN: { ORANGE: "STANDARD" },
  BF: { ORANGE: "OTP" },
  GM: { QMONEY: "QMONEY", WAVE: "WAVE" },
  SL: { ORANGE: "TWO_STEP" },
};

export function getOperatorFlow(operator: string, country?: string): OperatorFlow {
  const op = operator.toUpperCase();
  const documentedFlow = country ? documentedFlows[country.toUpperCase()]?.[op] : undefined;
  if (documentedFlow) return documentedFlow;

  // Orange flows are not global: the documented Cameroon, Senegal, Mali,
  // Guinea and RDC routes are direct. Keep this fallback only for legacy calls
  // that do not include a country.
  if (op === "WAVE") return "WAVE";
  if (op === "QMONEY") return "QMONEY";
  if (op === "ORANGE") return "OTP";
  return "STANDARD";
}
