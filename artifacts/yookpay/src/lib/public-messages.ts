const providerNamePattern =
  /(^|[^a-z0-9])(?:account[\s_-]?pe|afribapay|maviance|smobilpay|paydunya|pawa[\s_-]?pay|pixpay|mesomb|izi[\s_-]?change[\s_-]?pay|izi[\s_-]?pay|e[\s_-]?nkap)(?=$|[^a-z0-9])/i;

export function sanitizeProviderNames(message: unknown, fallback: string): string {
  if (typeof message !== "string" || !message.trim()) {
    return fallback;
  }

  if (providerNamePattern.test(message)) {
    const isEnglish =
      typeof document !== "undefined" &&
      document.documentElement.lang.toLowerCase().startsWith("en");
    return isEnglish
      ? "This operation could not be processed. Please try again later."
      : "Cette opération n’a pas pu être traitée. Réessayez plus tard.";
  }

  return message;
}
