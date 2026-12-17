import { Router } from "express";
import { providerWebhookRateLimit } from "../middlewares/rateLimitMiddleware";
import { logger } from "../lib/logger";
import {
  isTelegramWebhookRequestAuthorized,
  processTelegramUpdate,
} from "../lib/telegramBot";
import { getTelegramBotToken } from "../lib/telegramBotApi";

const router = Router();

router.post("/webhook", providerWebhookRateLimit, async (req, res) => {
  if (!getTelegramBotToken()) {
    res.status(503).json({ error: "TelegramNotConfigured" });
    return;
  }
  if (!isTelegramWebhookRequestAuthorized(req.get("x-telegram-bot-api-secret-token"))) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const update = req.body;
  res.status(200).json({ ok: true });
  setImmediate(() => {
    void processTelegramUpdate(update).catch((error) => {
      logger.warn(
        { errorName: error instanceof Error ? error.name : "UnknownError" },
        "Telegram webhook update failed.",
      );
    });
  });
});

export default router;
