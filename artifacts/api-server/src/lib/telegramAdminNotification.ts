import { escapeTelegramHtml } from "./telegramBotApi";

export interface TelegramAdminTransactionDetails {
  type: string;
  status: string;
  amount: unknown;
  fee: unknown;
  netAmount: unknown;
  currency: string;
  country: string | null;
  operator: string | null;
  phone: string | null;
  reference: string;
  providerReference: string | null;
  pixTransactionId: string | null;
  metadata: unknown;
  createdAt: Date | string;
  updatedAt: Date | string;
  accountNumber: string;
  accountName: string;
  accountEmail: string;
  accountPhone: string | null;
  accountCountry: string | null;
}

type Metadata = Record<string, unknown>;

function asMetadata(value: unknown): Metadata {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Metadata
    : {};
}

function rawText(value: unknown, fallback = "—", maxLength = 180): string {
  if (typeof value !== "string" && typeof value !== "number") return fallback;
  const text = String(value).trim();
  return text ? text.slice(0, maxLength) : fallback;
}

function htmlText(value: unknown, fallback = "—", maxLength = 180): string {
  return escapeTelegramHtml(rawText(value, fallback, maxLength));
}

function metadataText(metadata: Metadata, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = metadata[key];
    if (typeof value === "string" || typeof value === "number") {
      const normalized = String(value).trim();
      if (normalized) return normalized.slice(0, 180);
    }
  }
  return null;
}

function countryLabel(value: unknown): string {
  const country = rawText(value);
  if (!/^[A-Za-z]{2}$/.test(country)) return country;
  try {
    return new Intl.DisplayNames(["fr-FR"], { type: "region" }).of(country.toUpperCase()) ?? country;
  } catch {
    return country.toUpperCase();
  }
}

function operatorLabel(value: unknown): string {
  const operator = rawText(value);
  const normalized = operator.toUpperCase().replace(/[\s-]+/g, "_");
  const known: Record<string, string> = {
    MTN: "MTN Mobile Money",
    MTN_MOMO: "MTN Mobile Money",
    ORANGE: "Orange Money",
    ORANGE_MONEY: "Orange Money",
    MOOV: "Moov Money",
    MOOV_MONEY: "Moov Money",
    AIRTEL: "Airtel Money",
    AIRTEL_MONEY: "Airtel Money",
    WAVE: "Wave",
    BANK_TRANSFER: "Virement bancaire",
    CARD: "Carte bancaire",
    CRYPTO: "Crypto",
  };
  return known[normalized] ?? operator.replace(/_/g, " ");
}

function providerLabel(value: unknown): string {
  const provider = rawText(value);
  const normalized = provider.toUpperCase();
  const known: Record<string, string> = {
    AFRIBAPAY: "Afribapay",
    MESOMB: "MeSomb",
    PIXPAY: "PixPay",
    PAYDUNYA: "PayDunya",
    PAWAPAY: "pawaPay",
    ACCOUNTPE: "AccountPe",
    MAVIANCE: "Maviance",
    MAVIANCE_ENKAP: "e-nkap",
    IZICHANGE: "IziChangePay",
  };
  return known[normalized] ?? provider;
}

function money(value: unknown, currency: string): string {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return "—";
  const formatted = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(numeric);
  return `${formatted} ${escapeTelegramHtml(currency)}`;
}

function timestamp(value: Date | string, fallback: Date): string {
  const date = value instanceof Date ? value : new Date(value);
  const validDate = Number.isNaN(date.getTime()) ? fallback : date;
  return escapeTelegramHtml(new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Douala",
    dateStyle: "short",
    timeStyle: "medium",
  }).format(validDate));
}

function transactionTypeLabel(transaction: TelegramAdminTransactionDetails, metadata: Metadata): string {
  if (metadata.paymentLinkId !== undefined && metadata.paymentLinkId !== null) return "Lien de paiement";
  const source = metadataText(metadata, "source")?.toUpperCase();
  if (source === "API") {
    return transaction.type === "WITHDRAWAL" ? "Retrait via API" : "Dépôt via API";
  }
  if (transaction.type === "CARD_DEPOSIT") return "Dépôt par carte";
  if (transaction.type === "WITHDRAWAL") return "Retrait normal";
  if (transaction.type === "EXCHANGE") return "Échange";
  return "Dépôt normal";
}

function statusLabel(status: string): string {
  switch (status.toUpperCase()) {
    case "PENDING":
      return "En attente de confirmation du fournisseur";
    case "SUCCESS":
    case "COMPLETED":
    case "CONFIRMED":
      return "Confirmé";
    case "FAILED":
    case "REJECTED":
      return "Échoué";
    case "CANCELLED":
      return "Annulé";
    default:
      return status.replace(/_/g, " ");
  }
}

function headline(type: string, status: string): string {
  const eventType = type.toUpperCase();
  const eventStatus = status.toUpperCase();
  const success = ["SUCCESS", "COMPLETED", "CONFIRMED"].includes(eventStatus);
  const failed = ["FAILED", "REJECTED", "CANCELLED"].includes(eventStatus);
  if (eventType === "WITHDRAWAL") {
    return success
      ? "✅ <b>RETRAIT CONFIRMÉ</b>"
      : failed
        ? "❌ <b>RETRAIT ÉCHOUÉ</b>"
        : "⏳ <b>RETRAIT EN COURS</b>";
  }
  if (eventType === "EXCHANGE") {
    return success
      ? "✅ <b>ÉCHANGE CONFIRMÉ</b>"
      : failed
        ? "❌ <b>ÉCHANGE ÉCHOUÉ</b>"
        : "⏳ <b>ÉCHANGE EN COURS</b>";
  }
  return success
    ? "✅ <b>PAIEMENT REÇU / DÉPÔT CONFIRMÉ</b>"
    : failed
      ? "❌ <b>DÉPÔT ÉCHOUÉ</b>"
      : "⏳ <b>DÉPÔT EN COURS</b>";
}

function field(label: string, value: unknown, fallback = "—"): string {
  return `${label} : ${htmlText(value, fallback)}`;
}

export function formatTelegramTransactionAlert(
  eventType: string,
  transaction: TelegramAdminTransactionDetails,
  now = new Date(),
): string {
  const metadata = asMetadata(transaction.metadata);
  const transactionType = transaction.type.toUpperCase();
  const isWithdrawal = transactionType === "WITHDRAWAL";
  const isMerchantPayment =
    metadata.paymentLinkId !== undefined &&
    metadata.paymentLinkId !== null ||
    metadataText(metadata, "source")?.toUpperCase() === "API";
  const provider = providerLabel(metadataText(metadata, "provider", "gateway", "paymentProvider"));
  const operator = operatorLabel(transaction.operator);
  const linkTitle = metadataText(metadata, "paymentLinkTitle", "linkTitle");
  const customerName = metadataText(metadata, "customerName", "payerName");
  const customerEmail = metadataText(metadata, "customerEmail", "payerEmail");
  const customerPhone = metadataText(metadata, "customerPhone", "payerPhone");
  const payerName = customerName ?? (isMerchantPayment ? "Client" : transaction.accountName);
  const payerEmail = customerEmail ?? (isMerchantPayment ? "—" : transaction.accountEmail);
  const payerPhone = customerPhone ?? transaction.phone ?? transaction.accountPhone;
  const payerCountry = metadataText(metadata, "customerCountry", "payerCountry") ??
    transaction.country ??
    transaction.accountCountry;
  const paymentMethod = metadataText(metadata, "paymentMethod", "method") ?? operator;
  const beneficiaryName = isWithdrawal
    ? metadataText(metadata, "beneficiaryName", "recipientName")
    : transaction.accountName;
  const beneficiaryEmail = isWithdrawal
    ? metadataText(metadata, "beneficiaryEmail", "recipientEmail")
    : transaction.accountEmail;
  const beneficiaryPhone = isWithdrawal
    ? metadataText(metadata, "beneficiaryPhone", "recipientPhone") ?? transaction.phone
    : transaction.accountPhone;
  const beneficiaryCountry = isWithdrawal
    ? metadataText(metadata, "beneficiaryCountry", "recipientCountry") ?? transaction.country
    : transaction.accountCountry ?? transaction.country;
  const walletDebit = metadata.walletDebit ?? transaction.amount;
  const requestedAmount = metadata.requestedAmount ?? transaction.amount;
  const providerReference =
    transaction.providerReference ??
    transaction.pixTransactionId ??
    metadataText(metadata, "providerReference", "providerTransactionId", "afribapayOrderId", "merchantReference");
  const merchantReference = metadataText(metadata, "merchantReference", "externalReference", "orderId");
  const eventTime = transaction.updatedAt ?? transaction.createdAt;
  const lines = [
    headline(eventType || transaction.type, transaction.status),
    "",
    "<b>DÉTAILS DU PAIEMENT</b>",
    field("Type", transactionTypeLabel(transaction, metadata)),
    ...(linkTitle ? [field("Lien", linkTitle)] : []),
    field("Statut", statusLabel(transaction.status)),
    field("Montant brut", money(requestedAmount, transaction.currency)),
    isWithdrawal
      ? field("Montant net", money(transaction.netAmount, transaction.currency))
      : field("Montant crédité", money(transaction.netAmount, transaction.currency)),
    isWithdrawal
      ? field("Wallet débité", money(walletDebit, transaction.currency))
      : field("Wallet crédité", transaction.currency),
    field("Frais", money(transaction.fee, transaction.currency)),
    field("Passerelle", provider),
    "",
    "<b>RÉFÉRENCES</b>",
    `YookPay : <code>${htmlText(transaction.reference)}</code>`,
    ...(merchantReference ? [field("Site marchand", merchantReference)] : []),
    ...(providerReference ? [`Fournisseur : <code>${htmlText(providerReference)}</code>`] : []),
    field("Heure", timestamp(eventTime, now)),
    "",
    "<b>EXPÉDITEUR (PAYEUR)</b>",
    field("Nom", payerName),
    field("Email", payerEmail),
    field("Téléphone", payerPhone),
    field("Pays", countryLabel(payerCountry)),
    field("Opérateur", operator),
    field("Méthode de paiement", paymentMethod),
    "",
    "<b>BÉNÉFICIAIRE</b>",
    field("Nom", beneficiaryName),
    field("Email", beneficiaryEmail),
    field("Compte", isWithdrawal ? "—" : transaction.accountNumber),
    field("Téléphone", beneficiaryPhone),
    field("Pays", countryLabel(beneficiaryCountry)),
    ...(isWithdrawal ? [field("Opérateur", operator)] : []),
  ];

  return lines.join("\n");
}
