import { Router } from "express";
import { publicReadRateLimit } from "../middlewares/rateLimitMiddleware";
import { pool } from "@workspace/db";
import { sanitizePublicSupportLinks } from "../lib/supportLinks";

const router = Router();

// Public — no auth required (used by landing page and floating button)
router.get("/", publicReadRateLimit, async (_req, res) => {
  try {
    const r = await pool.query(
      "SELECT whatsapp_url, facebook_url, telegram_url, phone_url FROM support_links WHERE id = 1"
    );
    res.json(sanitizePublicSupportLinks(r.rows[0] ?? {}));
  } catch {
    res.status(500).json({ error: "InternalError" });
  }
});

export default router;
