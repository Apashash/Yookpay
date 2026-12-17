import { pgQuery } from "@workspace/db";
import { escapeTelegramHtml } from "./telegramBotApi";

type ReportPeriod = "today" | "week" | "month";

const numberFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

function amount(value: unknown, currency?: unknown): string {
  const parsed = Number(value ?? 0);
  const formatted = Number.isFinite(parsed) ? numberFormat.format(parsed) : "0";
  return currency ? `${formatted} ${escapeTelegramHtml(currency)}` : formatted;
}

function doualaLocalMidnight(now: Date): Date {
  const local = new Date(now.getTime() + 60 * 60 * 1000);
  return new Date(Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate(),
    -1,
  ));
}

export function getTelegramReportStart(
  period: ReportPeriod,
  now = new Date(),
): Date {
  const local = new Date(now.getTime() + 60 * 60 * 1000);
  const midnight = doualaLocalMidnight(now);
  if (period === "today") return midnight;
  if (period === "month") {
    return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, -1));
  }

  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  return new Date(midnight.getTime() - daysSinceMonday * 24 * 60 * 60 * 1000);
}

function dateLabel(date: unknown): string {
  if (!(date instanceof Date) && typeof date !== "string") return "—";
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("fr-FR", {
    timeZone: "Africa/Douala",
    dateStyle: "short",
    timeStyle: "short",
  });
}

function periodLabel(period: ReportPeriod): string {
  if (period === "today") return "aujourd’hui";
  if (period === "week") return "cette semaine";
  return "ce mois";
}

export async function getTelegramPeriodReport(period: ReportPeriod): Promise<string> {
  const start = getTelegramReportStart(period);
  const [transactions, users] = await Promise.all([
    pgQuery<any>(
      `SELECT status, type, currency,
              COUNT(*) AS tx_count,
              COALESCE(SUM(CASE WHEN status = 'SUCCESS' THEN CAST(amount AS DECIMAL(30,4)) ELSE 0 END), 0) AS successful_amount,
              COALESCE(SUM(CASE WHEN status = 'SUCCESS' THEN CAST(yookpay_margin AS DECIMAL(30,4)) ELSE 0 END), 0) AS margin
       FROM transactions
       WHERE created_at >= $1
       GROUP BY status, type, currency
       ORDER BY currency, type, status`,
      [start],
    ),
    pgQuery<any>("SELECT COUNT(*) AS total FROM users WHERE created_at >= $1", [start]),
  ]);

  const rows = transactions.rows;
  const successful = rows.filter((row) => row.status === "SUCCESS");
  const pendingCount = rows
    .filter((row) => row.status === "PENDING")
    .reduce((total, row) => total + Number(row.tx_count ?? 0), 0);
  const failedCount = rows
    .filter((row) => row.status === "FAILED")
    .reduce((total, row) => total + Number(row.tx_count ?? 0), 0);
  const successfulCount = successful.reduce(
    (total, row) => total + Number(row.tx_count ?? 0),
    0,
  );
  const byCurrency = new Map<string, { volume: number; margin: number }>();
  for (const row of successful) {
    const currency = String(row.currency ?? "N/A").toUpperCase();
    const current = byCurrency.get(currency) ?? { volume: 0, margin: 0 };
    current.volume += Number(row.successful_amount ?? 0);
    current.margin += Number(row.margin ?? 0);
    byCurrency.set(currency, current);
  }

  const currencyLines = [...byCurrency.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, totals]) =>
      `  • ${escapeTelegramHtml(currency)} : ${amount(totals.volume)} · marge ${amount(totals.margin)}`,
    );

  return [
    `📊 <b>Dashboard ${periodLabel(period)}</b>`,
    "",
    `👥 Nouveaux inscrits : ${Number(users.rows[0]?.total ?? 0)}`,
    `✅ Transactions réussies : ${successfulCount}`,
    `⏳ En attente : ${pendingCount}`,
    `❌ Échecs : ${failedCount}`,
    "",
    "<b>Volumes réussis et marge YookPay</b>",
    ...(currencyLines.length ? currencyLines : ["  • Aucune transaction réussie"]),
  ].join("\n");
}

export async function getTelegramPendingReport(): Promise<string> {
  const [transactions, documents, profiles] = await Promise.all([
    pgQuery<any>(
      `SELECT type, currency, COUNT(*) AS tx_count,
              COALESCE(SUM(CAST(amount AS DECIMAL(30,4))), 0) AS total_amount
       FROM transactions
       WHERE status = 'PENDING'
       GROUP BY type, currency
       ORDER BY type, currency`,
    ),
    pgQuery<any>("SELECT COUNT(*) AS total FROM kyc_documents WHERE status = 'PENDING'"),
    pgQuery<any>(
      `SELECT
         SUM(CASE WHEN kyc_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_kyc,
         SUM(CASE WHEN kyb_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_kyb
       FROM kyc_profiles`,
    ),
  ]);

  const transactionLines = transactions.rows.map((row) =>
    `• ${escapeTelegramHtml(row.type)} · ${escapeTelegramHtml(row.currency)} : ${Number(row.tx_count ?? 0)} (${amount(row.total_amount, row.currency)})`,
  );
  const profile = profiles.rows[0] ?? {};
  return [
    "⏳ <b>Éléments en attente</b>",
    "",
    "<b>Transactions</b>",
    ...(transactionLines.length ? transactionLines : ["• Aucune"]),
    "",
    `<b>Vérifications</b>`,
    `• Documents KYC/KYB à vérifier : ${Number(documents.rows[0]?.total ?? 0)}`,
    `• Profils KYC en attente : ${Number(profile.pending_kyc ?? 0)}`,
    `• Profils KYB en attente : ${Number(profile.pending_kyb ?? 0)}`,
  ].join("\n");
}

export async function getTelegramKycReport(): Promise<string> {
  const result = await pgQuery<any>(
    `SELECT
       SUM(CASE WHEN kyc_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_kyc,
       SUM(CASE WHEN kyc_status IN ('VERIFIED', 'APPROVED') THEN 1 ELSE 0 END) AS verified_kyc,
       SUM(CASE WHEN kyb_status = 'PENDING' THEN 1 ELSE 0 END) AS pending_kyb,
       SUM(CASE WHEN kyb_status IN ('VERIFIED', 'APPROVED') THEN 1 ELSE 0 END) AS verified_kyb
     FROM kyc_profiles`,
  );
  const profile = result.rows[0] ?? {};
  const [pendingDocs] = await pgQuery<any>(
    "SELECT COUNT(*) AS total FROM kyc_documents WHERE status = 'PENDING'",
  ).then((query) => query.rows);

  return [
    "🔑 <b>Résumé KYC / KYB</b>",
    "",
    `• KYC en attente : ${Number(profile.pending_kyc ?? 0)}`,
    `• KYC vérifiés : ${Number(profile.verified_kyc ?? 0)}`,
    `• KYB en attente : ${Number(profile.pending_kyb ?? 0)}`,
    `• KYB vérifiés : ${Number(profile.verified_kyb ?? 0)}`,
    `• Documents à examiner : ${Number(pendingDocs?.total ?? 0)}`,
  ].join("\n");
}

export async function getTelegramRecentUsersReport(): Promise<string> {
  const result = await pgQuery<any>(
    `SELECT id, name, email, country, created_at
     FROM users
     ORDER BY created_at DESC
     LIMIT 7`,
  );
  const lines = result.rows.map((user) =>
    `• #${Number(user.id)} ${escapeTelegramHtml(user.name)} · ${escapeTelegramHtml(user.country ?? "—")}\n  ${escapeTelegramHtml(user.email)} · ${dateLabel(user.created_at)}`,
  );
  return [
    "👥 <b>Inscriptions récentes</b>",
    "",
    ...(lines.length ? lines : ["Aucun compte trouvé."]),
  ].join("\n");
}

export async function getTelegramRevenueReport(): Promise<string> {
  const result = await pgQuery<any>(
    `SELECT currency, COUNT(*) AS tx_count,
            COALESCE(SUM(CAST(fee AS DECIMAL(30,4))), 0) AS provider_fees,
            COALESCE(SUM(CAST(yookpay_margin AS DECIMAL(30,4))), 0) AS yookpay_margin
     FROM transactions
     WHERE status = 'SUCCESS'
     GROUP BY currency
     ORDER BY currency`,
  );
  const lines = result.rows.map((row) =>
    `• ${escapeTelegramHtml(row.currency)} : marge ${amount(row.yookpay_margin)} · frais ${amount(row.provider_fees)} · ${Number(row.tx_count ?? 0)} opérations`,
  );
  return [
    "💰 <b>Revenus cumulés</b>",
    "<i>La marge correspond au champ YookPay enregistré sur les opérations réussies.</i>",
    "",
    ...(lines.length ? lines : ["Aucun revenu enregistré."]),
  ].join("\n");
}

export async function getTelegramTopBalancesReport(): Promise<string> {
  const result = await pgQuery<any>(
    `SELECT w.user_id, u.name, w.currency, w.country, w.balance
     FROM wallets w
     INNER JOIN users u ON u.id = w.user_id
     WHERE CAST(w.balance AS DECIMAL(30,4)) > 0
     ORDER BY CAST(w.balance AS DECIMAL(30,4)) DESC
     LIMIT 10`,
  );
  const lines = result.rows.map((wallet, index) =>
    `${index + 1}. #${Number(wallet.user_id)} ${escapeTelegramHtml(wallet.name)} · ${amount(wallet.balance, wallet.currency)} (${escapeTelegramHtml(wallet.country)})`,
  );
  return [
    "🏆 <b>Top 10 des soldes de portefeuilles</b>",
    "<i>Les montants de devises différentes ne sont pas directement comparables.</i>",
    "",
    ...(lines.length ? lines : ["Aucun solde positif."]),
  ].join("\n");
}

export async function getTelegramPlatformBalancesReport(): Promise<string> {
  const result = await pgQuery<any>(
    `SELECT currency, COALESCE(SUM(CAST(balance AS DECIMAL(30,4))), 0) AS total_balance
     FROM wallets
     GROUP BY currency
     ORDER BY currency`,
  );
  const lines = result.rows.map((wallet) =>
    `• ${escapeTelegramHtml(wallet.currency)} : ${amount(wallet.total_balance)}`,
  );
  return [
    "🏦 <b>Soldes des portefeuilles clients</b>",
    "<i>Ces totaux ne représentent pas les réserves détenues chez les fournisseurs de paiement.</i>",
    "",
    ...(lines.length ? lines : ["Aucun solde enregistré."]),
  ].join("\n");
}

export async function getTelegramActiveLinksReport(): Promise<string> {
  const result = await pgQuery<any>(
    `SELECT id, title, price_amount, currency, click_count, created_at
     FROM payment_links
     WHERE is_active = TRUE
     ORDER BY created_at DESC
     LIMIT 10`,
  );
  const lines = result.rows.map((link) => {
    const price = link.price_amount == null
      ? "prix libre"
      : amount(link.price_amount, link.currency);
    return `• #${Number(link.id)} ${escapeTelegramHtml(link.title)} · ${price} · ${Number(link.click_count ?? 0)} clics`;
  });
  return [
    "🔗 <b>Liens de paiement actifs</b>",
    "",
    ...(lines.length ? lines : ["Aucun lien actif."]),
  ].join("\n");
}

export async function getTelegramActiveCountriesReport(): Promise<string> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const result = await pgQuery<any>(
    `SELECT country, COUNT(*) AS tx_count
     FROM transactions
     WHERE created_at >= $1 AND country IS NOT NULL AND country <> ''
     GROUP BY country
     ORDER BY tx_count DESC, country
     LIMIT 20`,
    [since],
  );
  const lines = result.rows.map((row) =>
    `• ${escapeTelegramHtml(row.country)} : ${Number(row.tx_count ?? 0)} opérations sur 30 jours`,
  );
  return [
    "🌍 <b>Pays actifs</b>",
    "",
    ...(lines.length ? lines : ["Aucune opération sur les 30 derniers jours."]),
  ].join("\n");
}

export async function getTelegramUserReport(identifier: string): Promise<string> {
  const term = identifier.trim().slice(0, 160);
  if (!term) return "Indique un compte : <code>/user email, téléphone ou ID</code>.";

  const numericId = /^\d{1,10}$/.test(term) ? Number(term) : null;
  const result = numericId == null
    ? await pgQuery<any>(
      `SELECT id, name, email, phone, country, role, status, created_at
       FROM users
       WHERE LOWER(email) = LOWER($1) OR phone = $1
       ORDER BY id
       LIMIT 1`,
      [term],
    )
    : await pgQuery<any>(
      `SELECT id, name, email, phone, country, role, status, created_at
       FROM users
       WHERE id = $1 OR LOWER(email) = LOWER($2) OR phone = $2
       ORDER BY CASE WHEN id = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [numericId, term],
    );
  const user = result.rows[0];
  if (!user) return "Aucun utilisateur ne correspond à cette recherche.";

  const walletResult = await pgQuery<any>(
    `SELECT currency, country, balance, locked_balance
     FROM wallets
     WHERE user_id = $1
     ORDER BY currency, country`,
    [Number(user.id)],
  );
  const wallets = walletResult.rows.map((wallet) =>
    `• ${amount(wallet.balance, wallet.currency)} · ${escapeTelegramHtml(wallet.country)}${Number(wallet.locked_balance ?? 0) ? ` (bloqué ${amount(wallet.locked_balance, wallet.currency)})` : ""}`,
  );
  return [
    `👤 <b>Utilisateur #${Number(user.id)}</b>`,
    "",
    `Nom : ${escapeTelegramHtml(user.name)}`,
    `Email : ${escapeTelegramHtml(user.email)}`,
    `Téléphone : ${escapeTelegramHtml(user.phone ?? "—")}`,
    `Pays : ${escapeTelegramHtml(user.country ?? "—")}`,
    `Rôle / statut : ${escapeTelegramHtml(user.role)} / ${escapeTelegramHtml(user.status)}`,
    `Inscription : ${dateLabel(user.created_at)}`,
    "",
    "<b>Portefeuilles</b>",
    ...(wallets.length ? wallets : ["Aucun portefeuille."]),
  ].join("\n");
}

export async function getTelegramUserBalanceReport(identifier: string): Promise<string> {
  const report = await getTelegramUserReport(identifier);
  if (report.startsWith("Aucun utilisateur") || report.startsWith("Indique")) return report;
  const splitAt = report.indexOf("\n\n<b>Portefeuilles</b>");
  return splitAt >= 0 ? report.slice(splitAt + 2) : report;
}

export async function getTelegramTransactionReport(identifier: string): Promise<string> {
  const term = identifier.trim().slice(0, 100);
  if (!term) return "Indique une référence ou un ID : <code>/tx référence</code>.";

  const numericId = /^\d{1,10}$/.test(term) ? Number(term) : null;
  const result = numericId == null
    ? await pgQuery<any>(
      `SELECT t.id, t.user_id, t.type, t.status, t.amount, t.net_amount, t.fee,
              t.currency, t.country, t.operator, t.reference, t.created_at, u.name, u.email
       FROM transactions t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.reference = $1
       LIMIT 1`,
      [term],
    )
    : await pgQuery<any>(
      `SELECT t.id, t.user_id, t.type, t.status, t.amount, t.net_amount, t.fee,
              t.currency, t.country, t.operator, t.reference, t.created_at, u.name, u.email
       FROM transactions t
       INNER JOIN users u ON u.id = t.user_id
       WHERE t.id = $1 OR t.reference = $2
       ORDER BY CASE WHEN t.id = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [numericId, term],
    );
  const tx = result.rows[0];
  if (!tx) return "Aucune transaction ne correspond à cette référence.";

  return [
    `🔎 <b>Transaction #${Number(tx.id)}</b>`,
    "",
    `Référence : <code>${escapeTelegramHtml(tx.reference)}</code>`,
    `Statut : ${escapeTelegramHtml(tx.status)}`,
    `Type : ${escapeTelegramHtml(tx.type)}`,
    `Montant : ${amount(tx.amount, tx.currency)}`,
    `Net : ${amount(tx.net_amount, tx.currency)} · frais ${amount(tx.fee, tx.currency)}`,
    `Pays / opérateur : ${escapeTelegramHtml(tx.country ?? "—")} / ${escapeTelegramHtml(tx.operator ?? "—")}`,
    `Compte : #${Number(tx.user_id)} ${escapeTelegramHtml(tx.name)} · ${escapeTelegramHtml(tx.email)}`,
    `Date : ${dateLabel(tx.created_at)}`,
  ].join("\n");
}

export function getTelegramIpRestrictionReport(
  value = process.env.ADMIN_ALLOWED_IPS ?? "",
): string {
  const allowed = value.split(",").map((entry) => entry.trim()).filter(Boolean);
  return [
    "🛡️ <b>Restriction d’accès admin par IP</b>",
    "",
    allowed.length
      ? `Adresses autorisées :\n${allowed.map((ip) => `• <code>${escapeTelegramHtml(ip)}</code>`).join("\n")}`
      : "Aucune liste d’adresses autorisées n’est configurée.",
    "",
    "<i>YookPay ne maintient pas de liste d’IP bloquées dans le portail actuel.</i>",
  ].join("\n");
}

export async function getTelegramFullReport(): Promise<string> {
  const [month, pending, revenue] = await Promise.all([
    getTelegramPeriodReport("month"),
    getTelegramPendingReport(),
    getTelegramRevenueReport(),
  ]);
  return `${month}\n\n${pending}\n\n${revenue}`;
}
