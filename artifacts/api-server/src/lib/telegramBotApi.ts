import { createHash, timingSafeEqual } from "node:crypto";

export interface TelegramInlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface TelegramInlineKeyboardMarkup {
  inline_keyboard: TelegramInlineKeyboardButton[][];
}

export interface TelegramBotInfo {
  id: number;
  is_bot: boolean;
  first_name: string;
  username?: string;
}

interface TelegramApiEnvelope<T> {
  ok?: boolean;
  result?: T;
}

export class TelegramBotApiError extends Error {
  readonly code = "TELEGRAM_API_UNAVAILABLE";

  constructor() {
    super("Telegram API request failed.");
    this.name = "TelegramBotApiError";
  }
}

export function getTelegramBotToken(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const token = env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  return /^\d{5,20}:[A-Za-z0-9_-]{20,180}$/.test(token) ? token : null;
}

export function deriveTelegramWebhookSecret(token: string): string {
  return createHash("sha256")
    .update(`${token}:yookpay-telegram-webhook:v1`, "utf8")
    .digest("base64url");
}

export function matchesTelegramWebhookSecret(
  candidate: string | undefined,
  expected: string | null,
): boolean {
  if (!candidate || !expected || candidate.length > 256) return false;
  const supplied = Buffer.from(candidate, "utf8");
  const configured = Buffer.from(expected, "utf8");
  return supplied.length === configured.length && timingSafeEqual(supplied, configured);
}

export function escapeTelegramHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function truncateTelegramHtml(value: string, maxLength = 4000): string {
  if (value.length <= maxLength) return value;
  const limit = Math.max(0, maxLength);
  const closingTags: Record<string, string> = {
    b: "</b>",
    i: "</i>",
    code: "</code>",
  };
  const openTags: string[] = [];
  let output = "";
  let index = 0;
  const suffix = "…";

  while (index < value.length) {
    let token: string;
    let nextOpenTags = [...openTags];
    const closing = value.slice(index).match(/^<\/(b|i|code)>/);
    const opening = value.slice(index).match(/^<(b|i|code)>/);
    const entity = value.slice(index).match(/^&(?:#[0-9]+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/);

    if (closing) {
      token = closing[0];
      if (nextOpenTags.at(-1) === closing[1]) nextOpenTags.pop();
    } else if (opening) {
      token = opening[0];
      nextOpenTags.push(opening[1]);
    } else if (entity) {
      token = entity[0];
    } else {
      const codePoint = value.codePointAt(index);
      token = String.fromCodePoint(codePoint ?? 0);
    }

    const nextIndex = index + token.length;
    const nextClosures = nextOpenTags
      .slice()
      .reverse()
      .map((tag) => closingTags[tag])
      .join("");
    const shouldTruncate = nextIndex < value.length;
    const reserved = shouldTruncate ? suffix.length + nextClosures.length : 0;
    if (output.length + token.length + reserved > limit) break;

    output += token;
    openTags.splice(0, openTags.length, ...nextOpenTags);
    index = nextIndex;
  }

  if (index >= value.length) return output;
  const closures = openTags
    .slice()
    .reverse()
    .map((tag) => closingTags[tag])
    .join("");
  return `${output}${suffix}${closures}`;
}

export class TelegramBotApi {
  constructor(
    private readonly token: string,
    private readonly fetcher: typeof fetch = fetch,
    private readonly apiOrigin = "https://api.telegram.org",
  ) {}

  private async request<T>(method: string, body: Record<string, unknown>): Promise<T> {
    let response: Response;
    try {
      response = await this.fetcher(`${this.apiOrigin}/bot${this.token}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new TelegramBotApiError();
    }

    let payload: TelegramApiEnvelope<T> | null = null;
    try {
      payload = await response.json() as TelegramApiEnvelope<T>;
    } catch {
      throw new TelegramBotApiError();
    }

    if (!response.ok || payload?.ok !== true || payload.result === undefined) {
      throw new TelegramBotApiError();
    }
    return payload.result;
  }

  getMe(): Promise<TelegramBotInfo> {
    return this.request<TelegramBotInfo>("getMe", {});
  }

  setWebhook(url: string): Promise<boolean> {
    return this.request<boolean>("setWebhook", {
      url,
      secret_token: deriveTelegramWebhookSecret(this.token),
      allowed_updates: ["message", "callback_query"],
      max_connections: 1,
      drop_pending_updates: false,
    });
  }

  sendMessage(
    chatId: number,
    text: string,
    replyMarkup?: TelegramInlineKeyboardMarkup,
  ): Promise<unknown> {
    return this.request("sendMessage", {
      chat_id: chatId,
      text: truncateTelegramHtml(text),
      parse_mode: "HTML",
      disable_web_page_preview: true,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
  }

  answerCallbackQuery(callbackQueryId: string, text?: string): Promise<boolean> {
    return this.request<boolean>("answerCallbackQuery", {
      callback_query_id: callbackQueryId,
      ...(text ? { text: text.slice(0, 180) } : {}),
    });
  }
}
