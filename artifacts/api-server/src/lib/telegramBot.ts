import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db, pgQuery } from "@workspace/db";
import { platformConfigTable, transactionsTable, usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { logger } from "./logger";
import {
  TelegramBotApi,
  deriveTelegramWebhookSecret,
  escapeTelegramHtml,
  getTelegramBotToken,
  matchesTelegramWebhookSecret,
  type TelegramInlineKeyboardMarkup,
} from "./telegramBotApi";
import {
  formatTelegramTransactionAlert,
  type TelegramAdminTransactionDetails,
} from "./telegramAdminNotification";
import {
  getTelegramActiveCountriesReport,
  getTelegramActiveLinksReport,
  getTelegramFullReport,
  getTelegramIpRestrictionReport,
  getTelegramKycReport,
  getTelegramPendingReport,
  getTelegramPeriodReport,
  getTelegramPlatformBalancesReport,
  getTelegramRecentUsersReport,
  getTelegramRevenueReport,
  getTelegramTopBalancesReport,
  getTelegramTransactionReport,
  getTelegramUserBalanceReport,
  getTelegramUserReport,
} from "./telegramBotReports";

const TELEGRAM_CONFIG_KEY = "telegram_admin_bot";
const PAIRING_TTL_MS = 10 * 60 * 1000;
const ADMIN_PORTAL_URL = "https://ashtech-backadmin.yookpay.com";

const pairingSchema = z.object({
  codeHash: z.string().regex(/^[a-f0-9]{64}$/),
  adminId: z.number().int().positive(),
  expiresAt: z.string(),
}).strict().nullable();

const configSchema = z.object({
  linkedAdminId: z.number().int().positive().nullable(),
  chatId: z.number().int().positive().nullable(),
  adminName: z.string().max(255).nullable(),
  telegramUsername: z.string().max(64).nullable(),
  botUsername: z.string().max(64).nullable(),
  connectedAt: z.string().nullable(),
  pairing: pairingSchema,
}).strict();

type TelegramAdminConfig = z.infer<typeof configSchema>;

const telegramUpdateSchema = z.object({
  update_id: z.number().int().nonnegative().optional(),
  message: z.object({
    chat: z.object({
      id: z.number().int(),
      type: z.string(),
    }).passthrough(),
    from: z.object({
      id: z.number().int(),
      first_name: z.string().optional(),
      username: z.string().optional(),
    }).passthrough().optional(),
    text: z.string().optional(),
  }).passthrough().optional(),
  callback_query: z.object({
    id: z.string().min(1).max(256),
    from: z.object({
      id: z.number().int(),
      first_name: z.string().optional(),
      username: z.string().optional(),
    }).passthrough(),
    data: z.string().max(64).optional(),
    message: z.object({
      chat: z.object({
        id: z.number().int(),
        type: z.string(),
      }).passthrough(),
    }).passthrough().optional(),
  }).passthrough().optional(),
}).passthrough();

type TelegramUpdate = z.infer<typeof telegramUpdateSchema>;

export class TelegramBotSetupError extends Error {
  constructor(
    readonly code: string,
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "TelegramBotSetupError";
  }
}

function emptyConfig(): TelegramAdminConfig {
  return {
    linkedAdminId: null,
    chatId: null,
    adminName: null,
    telegramUsername: null,
    botUsername: null,
    connectedAt: null,
    pairing: null,
  };
}

async function readConfig(): Promise<{ config: TelegramAdminConfig; raw: string | null }> {
  const result = await db
    .select({ value: platformConfigTable.value })
    .from(platformConfigTable)
    .where(eq(platformConfigTable.key, TELEGRAM_CONFIG_KEY))
    .limit(1);
  const raw = result[0]?.value ?? null;
  if (raw === null) return { config: emptyConfig(), raw: null };

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("Telegram configuration is invalid.");
  }
  const parsed = configSchema.safeParse(value);
  if (!parsed.success) throw new Error("Telegram configuration is invalid.");
  return { config: parsed.data, raw };
}

async function writeConfig(
  config: TelegramAdminConfig,
  expectedRaw?: string | null,
): Promise<boolean> {
  const value = JSON.stringify(config);
  if (expectedRaw !== undefined && expectedRaw !== null) {
    const updated = await pgQuery(
      `UPDATE platform_config
       SET value = $1, updated_at = NOW()
       WHERE "key" = $2 AND value = $3`,
      [value, TELEGRAM_CONFIG_KEY, expectedRaw],
    );
    return updated.affectedRows > 0;
  }
  if (expectedRaw === null) {
    const current = await db
      .select({ key: platformConfigTable.key })
      .from(platformConfigTable)
      .where(eq(platformConfigTable.key, TELEGRAM_CONFIG_KEY))
      .limit(1);
    if (current.length) return false;
  }

  await pgQuery(
    `INSERT INTO platform_config ("key", value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT ("key") DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [TELEGRAM_CONFIG_KEY, value],
  );
  return true;
}

function webhookUrl(): string {
  if (process.env.NODE_ENV !== "production") {
    throw new TelegramBotSetupError(
      "TELEGRAM_PRODUCTION_REQUIRED",
      409,
      "La connexion Telegram doit être lancée depuis le portail YookPay publié.",
    );
  }
  return "https://api.yookpay.com/api/telegram/webhook";
}

export async function getTelegramAdminStatus(adminId: number) {
  const { config } = await readConfig();
  const tokenConfigured = getTelegramBotToken() !== null;
  const linkedOwnerActive = config.linkedAdminId !== null
    ? await isActiveAdmin(config.linkedAdminId)
    : false;
  const pendingOwnerActive = config.pairing !== null &&
    Date.parse(config.pairing.expiresAt) > Date.now()
    ? await isActiveAdmin(config.pairing.adminId)
    : false;
  const connected =
    config.chatId !== null &&
    config.linkedAdminId !== null &&
    linkedOwnerActive;
  const linkedToCurrentAdmin = connected && config.linkedAdminId === adminId;
  const pairingOwnedByAnotherAdmin =
    config.pairing !== null &&
    Date.parse(config.pairing.expiresAt) > Date.now() &&
    config.pairing.adminId !== adminId &&
    pendingOwnerActive;
  const ownedByAnotherAdmin =
    (connected && config.linkedAdminId !== adminId) ||
    pairingOwnedByAnotherAdmin;

  return {
    tokenConfigured,
    connected,
    linkedToCurrentAdmin,
    canPair: tokenConfigured &&
      process.env.NODE_ENV === "production" &&
      !ownedByAnotherAdmin,
    botUsername: config.botUsername,
    linkedAdminName: linkedToCurrentAdmin ? config.adminName : null,
    telegramUsername: linkedToCurrentAdmin ? config.telegramUsername : null,
    connectedAt: linkedToCurrentAdmin ? config.connectedAt : null,
    message: !tokenConfigured
      ? "Ajoutez TELEGRAM_BOT_TOKEN dans les variables sécurisées de Hostinger."
      : process.env.NODE_ENV !== "production"
        ? "L’appairage se fera depuis le portail YookPay publié."
        : pairingOwnedByAnotherAdmin
          ? "Une connexion est déjà en attente pour un autre compte administrateur."
          : connected
          ? linkedToCurrentAdmin
            ? "Le bot est connecté à votre compte administrateur."
            : "Un compte administrateur est déjà connecté à ce bot."
          : "Le bot est prêt à être appairé.",
  };
}

export async function createTelegramAdminPairing(adminId: number) {
  const token = getTelegramBotToken();
  if (!token) {
    throw new TelegramBotSetupError(
      "TELEGRAM_BOT_TOKEN_MISSING",
      503,
      "Le jeton du bot Telegram n’est pas configuré sur le serveur.",
    );
  }
  const url = webhookUrl();
  const [admin] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      role: usersTable.role,
      status: usersTable.status,
    })
    .from(usersTable)
    .where(eq(usersTable.id, adminId))
    .limit(1);
  if (!admin || admin.role !== "ADMIN" || admin.status !== "ACTIVE") {
    throw new TelegramBotSetupError(
      "TELEGRAM_ADMIN_INACTIVE",
      403,
      "Ce compte administrateur ne peut pas connecter le bot.",
    );
  }

  const current = await readConfig();
  if (
    current.config.linkedAdminId !== null &&
    current.config.linkedAdminId !== adminId &&
    await isActiveAdmin(current.config.linkedAdminId)
  ) {
    throw new TelegramBotSetupError(
      "TELEGRAM_LINK_OWNED_BY_OTHER_ADMIN",
      409,
      "Ce bot est déjà connecté à un autre compte administrateur.",
    );
  }
  if (
    current.config.pairing !== null &&
    current.config.pairing.adminId !== adminId &&
    Date.parse(current.config.pairing.expiresAt) > Date.now() &&
    await isActiveAdmin(current.config.pairing.adminId)
  ) {
    throw new TelegramBotSetupError(
      "TELEGRAM_PAIRING_PENDING",
      409,
      "Une connexion est déjà en attente pour un autre compte administrateur.",
    );
  }

  const api = new TelegramBotApi(token);
  let botInfo;
  try {
    botInfo = await api.getMe();
    if (!botInfo.username) throw new Error("Missing bot username.");
    await api.setWebhook(url);
  } catch {
    throw new TelegramBotSetupError(
      "TELEGRAM_BOT_SETUP_FAILED",
      502,
      "Telegram n’a pas pu préparer le bot. Vérifiez son jeton et réessayez.",
    );
  }

  const rawCode = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + PAIRING_TTL_MS).toISOString();
  const nextConfig: TelegramAdminConfig = {
    ...current.config,
    botUsername: botInfo.username,
    pairing: {
      codeHash: createHash("sha256").update(rawCode, "utf8").digest("hex"),
      adminId,
      expiresAt,
    },
  };
  if (!(await writeConfig(nextConfig, current.raw))) {
    throw new TelegramBotSetupError(
      "TELEGRAM_LINK_CHANGED",
      409,
      "La connexion du bot a changé. Rechargez les paramètres et réessayez.",
    );
  }

  return {
    botUsername: botInfo.username,
    pairingUrl: `https://t.me/${encodeURIComponent(botInfo.username)}?start=${rawCode}`,
    expiresAt,
  };
}

export async function unlinkTelegramAdmin(adminId: number): Promise<void> {
  const { config } = await readConfig();
  const otherLinkedAdminActive = config.linkedAdminId !== null &&
    config.linkedAdminId !== adminId &&
    await isActiveAdmin(config.linkedAdminId);
  const otherPairingAdminActive = config.pairing !== null &&
    config.pairing.adminId !== adminId &&
    Date.parse(config.pairing.expiresAt) > Date.now() &&
    await isActiveAdmin(config.pairing.adminId);
  if (otherLinkedAdminActive || otherPairingAdminActive) {
    throw new TelegramBotSetupError(
      "TELEGRAM_LINK_OWNED_BY_OTHER_ADMIN",
      403,
      "Seul l’administrateur qui a connecté ce bot peut le délier.",
    );
  }
  if (config.linkedAdminId === null && config.pairing === null) return;
  await pgQuery('DELETE FROM platform_config WHERE "key" = $1', [TELEGRAM_CONFIG_KEY]);
}

function equalHexHash(expected: string, candidate: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(expected) || !/^[a-f0-9]{64}$/.test(candidate)) {
    return false;
  }
  const left = Buffer.from(expected, "hex");
  const right = Buffer.from(candidate, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

async function isActiveAdmin(adminId: number): Promise<boolean> {
  const [admin] = await db
    .select({ role: usersTable.role, status: usersTable.status })
    .from(usersTable)
    .where(eq(usersTable.id, adminId))
    .limit(1);
  return admin?.role === "ADMIN" && admin.status === "ACTIVE";
}

const menu: TelegramInlineKeyboardMarkup = {
    inline_keyboard: [
      [
        { text: "📊 Dashboard mois", callback_data: "report:month" },
        { text: "📅 Aujourd’hui", callback_data: "report:today" },
      ],
      [
        { text: "📅 Cette semaine", callback_data: "report:week" },
        { text: "⏳ En attente", callback_data: "report:pending" },
      ],
      [
        { text: "🔑 KYC résumé", callback_data: "report:kyc" },
        { text: "👥 Inscrits récents", callback_data: "report:users" },
      ],
      [
        { text: "💰 Revenus", callback_data: "report:revenue" },
        { text: "📋 Rapport complet", callback_data: "report:full" },
      ],
      [
        { text: "🏆 Top 10 soldes", callback_data: "report:top" },
        { text: "🏦 Soldes wallets", callback_data: "report:wallets" },
      ],
      [
        { text: "🔗 Liens actifs", callback_data: "report:links" },
        { text: "🌍 Pays actifs", callback_data: "report:countries" },
      ],
      [
        { text: "👤 Info utilisateur", callback_data: "prompt:user" },
        { text: "💵 Solde utilisateur", callback_data: "prompt:balance" },
      ],
      [
        { text: "🚫 Bannir user", callback_data: "portal:ban" },
        { text: "✅ Débannir user", callback_data: "portal:unban" },
      ],
      [
        { text: "🔐 Reset password", callback_data: "portal:password" },
        { text: "🔎 Vérifier tx", callback_data: "prompt:transaction" },
      ],
      [
        { text: "💱 Modifier taux FX", callback_data: "portal:fx" },
        { text: "📧 Broadcast email", callback_data: "portal:broadcast" },
      ],
      [
        { text: "🛡️ Restrictions IP", callback_data: "report:ips" },
        { text: "📖 Aide", callback_data: "help" },
      ],
    ],
  };

function getApi(): TelegramBotApi | null {
  const token = getTelegramBotToken();
  return token ? new TelegramBotApi(token) : null;
}

export function formatTelegramAdminAlert(
  type: string,
  title: string,
  body: string,
  now = new Date(),
): string {
  const icon = type === "DEPOSIT"
    ? "💳"
    : type === "WITHDRAWAL"
      ? "💸"
      : type === "EXCHANGE"
        ? "🔄"
        : type === "KYC"
          ? "🪪"
          : "👤";
  const timestamp = now.toLocaleString("fr-FR", {
    timeZone: "Africa/Douala",
    dateStyle: "short",
    timeStyle: "medium",
  });
  const safeBody = escapeTelegramHtml(body).slice(0, 3000);
  return [
    `${icon} <b>${escapeTelegramHtml(title).slice(0, 240)}</b>`,
    "—",
    safeBody,
    "",
    `🕒 ${escapeTelegramHtml(timestamp)}`,
  ].join("\n");
}

async function getTelegramAdminTransactionDetails(
  transactionId: number,
): Promise<TelegramAdminTransactionDetails | null> {
  const [details] = await db
    .select({
      type: transactionsTable.type,
      status: transactionsTable.status,
      amount: transactionsTable.amount,
      fee: transactionsTable.fee,
      netAmount: transactionsTable.netAmount,
      currency: transactionsTable.currency,
      country: transactionsTable.country,
      operator: transactionsTable.operator,
      phone: transactionsTable.phone,
      reference: transactionsTable.reference,
      providerReference: transactionsTable.providerReference,
      pixTransactionId: transactionsTable.pixTransactionId,
      metadata: transactionsTable.metadata,
      createdAt: transactionsTable.createdAt,
      updatedAt: transactionsTable.updatedAt,
      accountNumber: usersTable.accountNumber,
      accountName: usersTable.name,
      accountEmail: usersTable.email,
      accountPhone: usersTable.phone,
      accountCountry: usersTable.country,
    })
    .from(transactionsTable)
    .innerJoin(usersTable, eq(transactionsTable.userId, usersTable.id))
    .where(eq(transactionsTable.id, transactionId))
    .limit(1);

  return details ?? null;
}

export async function dispatchTelegramAdminNotification(
  type: string,
  title: string,
  body: string,
  transactionId?: number,
): Promise<void> {
  const api = getApi();
  if (!api) return;
  try {
    const { config } = await readConfig();
    if (!config.chatId || !config.linkedAdminId) return;
    if (!(await isActiveAdmin(config.linkedAdminId))) return;
    let transactionDetails: TelegramAdminTransactionDetails | null = null;
    if (Number.isSafeInteger(transactionId) && Number(transactionId) > 0) {
      try {
        transactionDetails = await getTelegramAdminTransactionDetails(Number(transactionId));
      } catch (error) {
        logger.warn(
          { errorName: error instanceof Error ? error.name : "UnknownError" },
          "Telegram transaction details unavailable; sending the compact notification.",
        );
      }
    }
    await api.sendMessage(
      config.chatId,
      transactionDetails
        ? formatTelegramTransactionAlert(type, transactionDetails)
        : formatTelegramAdminAlert(type, title, body),
    );
  } catch (error) {
    logger.warn(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Telegram admin notification delivery failed.",
    );
  }
}

async function sendMenu(api: TelegramBotApi, chatId: number): Promise<void> {
  await api.sendMessage(
    chatId,
    "🏦 <b>YookPay — Panel Admin</b>\n\nChoisissez une action 👇",
    menu,
  );
}

async function completePairing(
  api: TelegramBotApi,
  chatId: number,
  senderId: number,
  rawCode: string,
  sender: { first_name?: string; username?: string },
): Promise<boolean> {
  if (chatId !== senderId || rawCode.length > 64) return false;
  const current = await readConfig();
  const pending = current.config.pairing;
  if (!current.raw || !pending || Date.parse(pending.expiresAt) <= Date.now()) {
    return false;
  }
  const candidateHash = createHash("sha256").update(rawCode, "utf8").digest("hex");
  if (!equalHexHash(pending.codeHash, candidateHash)) return false;
  if (!(await isActiveAdmin(pending.adminId))) return false;

  const nextConfig: TelegramAdminConfig = {
    ...current.config,
    linkedAdminId: pending.adminId,
    chatId,
    adminName: sender.first_name?.slice(0, 255) ?? "Administrateur",
    telegramUsername: sender.username?.slice(0, 64) ?? null,
    connectedAt: new Date().toISOString(),
    pairing: null,
  };
  const saved = await writeConfig(nextConfig, current.raw);
  if (!saved) return false;

  await api.sendMessage(
    chatId,
    "✅ <b>Bot YookPay connecté</b>\n\nLes notifications administrateur arriveront dans cette conversation. Les actions sensibles s’ouvrent dans le portail YookPay sécurisé.",
  );
  await sendMenu(api, chatId);
  return true;
}

export function isAuthorizedChat(
  config: Pick<TelegramAdminConfig, "chatId" | "linkedAdminId">,
  chatId: number,
  senderId: number,
): boolean {
  // linkedAdminId is a YookPay user ID; chatId and senderId are Telegram IDs.
  return Boolean(
    config.chatId !== null &&
    config.linkedAdminId !== null &&
    config.chatId === chatId &&
    chatId === senderId,
  );
}

async function sendPortalAction(
  api: TelegramBotApi,
  chatId: number,
  action: string,
): Promise<void> {
  const actions: Record<string, { title: string; path: string }> = {
    ban: { title: "Gérer les comptes utilisateurs", path: "/admin/users" },
    unban: { title: "Gérer les comptes utilisateurs", path: "/admin/users" },
    password: { title: "Ouvrir la gestion des comptes", path: "/admin/users" },
    fx: { title: "Gérer les frais et taux", path: "/admin/fees" },
  };
  if (action === "broadcast") {
    await api.sendMessage(
      chatId,
      "La diffusion d’emails groupés n’est pas encore disponible dans YookPay. Aucun email n’a été envoyé.",
    );
    return;
  }

  const selected = actions[action];
  if (!selected) return;
  await api.sendMessage(
    chatId,
    `${escapeTelegramHtml(selected.title)}\n\nCette action s’ouvre dans le portail afin de conserver les protections MFA et PIN de YookPay.`,
    {
      inline_keyboard: [[{
        text: "Ouvrir le portail YookPay",
        url: `${ADMIN_PORTAL_URL}${selected.path}`,
      }]],
    },
  );
}

async function processCallback(
  api: TelegramBotApi,
  update: NonNullable<TelegramUpdate["callback_query"]>,
): Promise<void> {
  const message = update.message;
  if (!message) {
    await api.answerCallbackQuery(update.id, "Ouvrez le menu dans la conversation privée du bot.");
    return;
  }

  const { config } = await readConfig();
  if (!isAuthorizedChat(config, message.chat.id, update.from.id) || message.chat.type !== "private") {
    await api.answerCallbackQuery(update.id, "Accès non autorisé.");
    return;
  }
  if (!(await isActiveAdmin(config.linkedAdminId!))) {
    await api.answerCallbackQuery(update.id, "Le compte administrateur n’est plus actif.");
    return;
  }
  await api.answerCallbackQuery(update.id);

  const data = update.data ?? "";
  const reportBuilders: Record<string, () => Promise<string>> = {
    today: () => getTelegramPeriodReport("today"),
    week: () => getTelegramPeriodReport("week"),
    month: () => getTelegramPeriodReport("month"),
    pending: getTelegramPendingReport,
    kyc: getTelegramKycReport,
    users: getTelegramRecentUsersReport,
    revenue: getTelegramRevenueReport,
    full: getTelegramFullReport,
    top: getTelegramTopBalancesReport,
    wallets: getTelegramPlatformBalancesReport,
    links: getTelegramActiveLinksReport,
    countries: getTelegramActiveCountriesReport,
    ips: async () => getTelegramIpRestrictionReport(),
  };
  if (data.startsWith("report:")) {
    const report = reportBuilders[data.slice("report:".length)];
    if (report) await api.sendMessage(message.chat.id, await report());
    return;
  }
  if (data === "menu") {
    await sendMenu(api, message.chat.id);
    return;
  }
  if (data === "help") {
    await api.sendMessage(
      message.chat.id,
      [
        "📖 <b>Aide YookPay</b>",
        "",
        "<code>/user email, téléphone ou ID</code> — profil et portefeuilles",
        "<code>/balance email, téléphone ou ID</code> — soldes de l’utilisateur",
        "<code>/tx référence ou ID</code> — état d’une transaction",
        "<code>/menu</code> — afficher les actions",
        "",
        "Les modifications de compte et de taux s’effectuent dans le portail sécurisé.",
      ].join("\n"),
      { inline_keyboard: [[{ text: "⬅️ Menu principal", callback_data: "menu" }]] },
    );
    return;
  }
  if (data === "prompt:user" || data === "prompt:balance" || data === "prompt:transaction") {
    const prompt = data === "prompt:user"
      ? "Envoie <code>/user email, téléphone ou ID</code>."
      : data === "prompt:balance"
        ? "Envoie <code>/balance email, téléphone ou ID</code>."
        : "Envoie <code>/tx référence ou ID</code>.";
    await api.sendMessage(message.chat.id, prompt);
    return;
  }
  if (data.startsWith("portal:")) {
    await sendPortalAction(api, message.chat.id, data.slice("portal:".length));
  }
}

async function processMessage(
  api: TelegramBotApi,
  message: NonNullable<TelegramUpdate["message"]>,
): Promise<void> {
  const text = message.text?.trim() ?? "";
  if (!text.startsWith("/")) return;
  const [rawCommand, ...parts] = text.split(/\s+/);
  const command = rawCommand.split("@")[0].toLowerCase();

  if (command === "/start") {
    const rawCode = parts[0] ?? "";
    if (rawCode) {
      const paired = message.chat.type === "private" && message.from
        ? await completePairing(
          api,
          message.chat.id,
          message.from.id,
          rawCode,
          message.from,
        )
        : false;
      if (!paired) {
        await api.sendMessage(
          message.chat.id,
          "Ce lien d’appairage est invalide ou expiré. Génère un nouveau lien depuis les paramètres admin YookPay.",
        );
      }
      return;
    }

    const { config } = await readConfig();
    if (
      message.chat.type === "private" &&
      message.from &&
      isAuthorizedChat(config, message.chat.id, message.from.id) &&
      await isActiveAdmin(config.linkedAdminId!)
    ) {
      await sendMenu(api, message.chat.id);
    } else {
      await api.sendMessage(
        message.chat.id,
        "Ce bot est privé. Pour le connecter, génère un lien d’appairage depuis Paramètres → Bot Telegram dans le portail YookPay.",
      );
    }
    return;
  }

  const { config } = await readConfig();
  if (
    message.chat.type !== "private" ||
    !message.from ||
    !isAuthorizedChat(config, message.chat.id, message.from.id) ||
    !(await isActiveAdmin(config.linkedAdminId!))
  ) {
    return;
  }

  const term = parts.join(" ").trim();
  if (command === "/menu" || command === "/help") {
    await sendMenu(api, message.chat.id);
  } else if (command === "/user") {
    await api.sendMessage(message.chat.id, await getTelegramUserReport(term));
  } else if (command === "/balance") {
    await api.sendMessage(message.chat.id, await getTelegramUserBalanceReport(term));
  } else if (command === "/tx") {
    await api.sendMessage(message.chat.id, await getTelegramTransactionReport(term));
  }
}

export async function processTelegramUpdate(value: unknown): Promise<void> {
  const parsed = telegramUpdateSchema.safeParse(value);
  if (!parsed.success) return;
  const api = getApi();
  if (!api) return;

  try {
    if (parsed.data.message) {
      await processMessage(api, parsed.data.message);
    } else if (parsed.data.callback_query) {
      await processCallback(api, parsed.data.callback_query);
    }
  } catch (error) {
    logger.warn(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
      },
      "Telegram bot update processing failed.",
    );
  }
}

export function isTelegramWebhookRequestAuthorized(
  suppliedSecret: string | undefined,
): boolean {
  const token = getTelegramBotToken();
  if (!token) return false;
  return matchesTelegramWebhookSecret(
    suppliedSecret,
    deriveTelegramWebhookSecret(token),
  );
}
