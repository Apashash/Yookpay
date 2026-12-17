import assert from "node:assert/strict";
import test from "node:test";
import {
  TelegramBotApi,
  deriveTelegramWebhookSecret,
  escapeTelegramHtml,
  getTelegramBotToken,
  matchesTelegramWebhookSecret,
  truncateTelegramHtml,
} from "./telegramBotApi";
import {
  isAuthorizedChat,
  isTelegramWebhookRequestAuthorized,
} from "./telegramBot";

const token = "123456789:abcdefghijklmnopqrstuvwxyz0123456789ABCDE";

test("Telegram bot token validation accepts BotFather-shaped tokens only", () => {
  assert.equal(getTelegramBotToken({ TELEGRAM_BOT_TOKEN: token }), token);
  assert.equal(getTelegramBotToken({ TELEGRAM_BOT_TOKEN: "not-a-token" }), null);
  assert.equal(getTelegramBotToken({}), null);
});

test("Telegram webhook secret is deterministic and compared without timing leaks", () => {
  const secret = deriveTelegramWebhookSecret(token);
  assert.equal(secret, deriveTelegramWebhookSecret(token));
  assert.equal(matchesTelegramWebhookSecret(secret, secret), true);
  assert.equal(matchesTelegramWebhookSecret(`${secret}x`, secret), false);
  assert.equal(matchesTelegramWebhookSecret(undefined, secret), false);
});

test("Telegram webhook authorization rejects missing and incorrect request headers", () => {
  const previous = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = token;
  try {
    const secret = deriveTelegramWebhookSecret(token);
    assert.equal(isTelegramWebhookRequestAuthorized(secret), true);
    assert.equal(isTelegramWebhookRequestAuthorized("invalid-test-secret"), false);
    assert.equal(isTelegramWebhookRequestAuthorized(undefined), false);
  } finally {
    if (previous === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = previous;
  }
});

test("Telegram admin authorization compares Telegram IDs, not YookPay admin IDs", () => {
  const linkedAdmin = { linkedAdminId: 42, chatId: 9001 };

  assert.equal(isAuthorizedChat(linkedAdmin, 9001, 9001), true);
  assert.equal(isAuthorizedChat(linkedAdmin, 9001, 9002), false);
  assert.equal(isAuthorizedChat(linkedAdmin, 9002, 9001), false);
  assert.equal(isAuthorizedChat({ linkedAdminId: null, chatId: 9001 }, 9001, 9001), false);
  assert.equal(isAuthorizedChat({ linkedAdminId: 42, chatId: null }, 9001, 9001), false);
});

test("Telegram HTML escaping protects notification content", () => {
  assert.equal(
    escapeTelegramHtml(`<Compte & "YookPay">`),
    "&lt;Compte &amp; &quot;YookPay&quot;&gt;",
  );
});

test("Telegram truncation preserves HTML tags and entities at message limits", () => {
  const truncatedTag = truncateTelegramHtml(`<b>${"x".repeat(50)}</b>`, 12);
  assert.equal(truncatedTag, `<b>xxxx…</b>`);
  assert.equal(truncatedTag.length, 12);

  const truncatedEntity = truncateTelegramHtml(`${"&amp;".repeat(10)}`, 12);
  assert.equal(truncatedEntity, `${"&amp;".repeat(2)}…`);
});

test("setWebhook sends a derived secret and only the required update types", async () => {
  let capturedUrl = "";
  let capturedBody: Record<string, unknown> = {};
  const fetcher = (async (
    input: Parameters<typeof fetch>[0],
    init?: Parameters<typeof fetch>[1],
  ) => {
    capturedUrl = String(input);
    capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    return new Response(JSON.stringify({ ok: true, result: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  const api = new TelegramBotApi(token, fetcher, "https://telegram.test");

  assert.equal(await api.setWebhook("https://api.yookpay.com/api/telegram/webhook"), true);
  assert.equal(capturedUrl, `https://telegram.test/bot${token}/setWebhook`);
  assert.equal(
    capturedBody.secret_token,
    deriveTelegramWebhookSecret(token),
  );
  assert.deepEqual(capturedBody.allowed_updates, ["message", "callback_query"]);
  assert.equal(capturedBody.drop_pending_updates, false);
});

test("Telegram API failures do not expose the bot token", async () => {
  const fetcher = (async () => new Response(
    JSON.stringify({ ok: false, description: "Unauthorized" }),
    { status: 401, headers: { "content-type": "application/json" } },
  )) as typeof fetch;
  const api = new TelegramBotApi(token, fetcher, "https://telegram.test");
  await assert.rejects(api.getMe(), (error: Error) => {
    assert.equal(error.message.includes(token), false);
    assert.equal(error.message, "Telegram API request failed.");
    return true;
  });
});
