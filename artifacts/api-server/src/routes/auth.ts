import { Router } from "express";
import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";
import { db, insertAndSelect, insertIfAbsent } from "@workspace/db";
import { platformConfigTable, usersTable, walletsTable } from "@workspace/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { authMiddleware, getJwtSecret, signToken, type AuthRequest } from "../middlewares/authMiddleware";
import { authRateLimit } from "../middlewares/rateLimitMiddleware";
import { requireTurnstile } from "../middlewares/turnstileMiddleware";
import { isMaintenanceEnabled, MAINTENANCE_MESSAGE } from "../lib/maintenance";
import { createAdminNotification } from "../lib/notify";
import { isSafeWebhookTarget } from "../lib/secureWebhookTarget";
import { z } from "zod";

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(1),
  phone: z.string().min(6, "Numéro invalide"),
  country: z.enum(["CM", "SN", "CD", "BJ", "BF", "CG", "CI", "GA", "GM", "GN", "ML", "TG"]),
  turnstileToken: z.string().min(1).max(2048),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  turnstileToken: z.string().min(1).max(2048),
});

const adminBootstrapSchema = z.object({
  secret: z.string().min(32).max(256),
});

const adminBootstrapMarker = "admin_bootstrap_used";

function matchesAdminBootstrapSecret(supplied: string, expected: string): boolean {
  const suppliedBytes = Buffer.from(supplied, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");
  return suppliedBytes.length === expectedBytes.length && timingSafeEqual(suppliedBytes, expectedBytes);
}

router.post("/register", authRateLimit, requireTurnstile("register"), async (req, res) => {
  const parse = registerSchema.safeParse(req.body);
  if (!parse.success) {
    const issue = parse.error.issues[0];
    const detail = issue ? `${issue.path.join(".")}: ${issue.message}` : "Invalid registration data";
    res.status(400).json({ error: "ValidationError", message: detail });
    return;
  }

  const { email, password, name, phone, country } = parse.data;

  try {
    if (!getJwtSecret()) {
      res.status(503).json({ error: "AuthUnavailable", message: "L’authentification n’est pas configurée de façon sécurisée." });
      return;
    }
    if (await isMaintenanceEnabled()) {
      res.status(503).json({
        error: "MaintenanceMode",
        maintenance: true,
        message: MAINTENANCE_MESSAGE,
      });
      return;
    }

    const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(400).json({ error: "Conflict", message: "Email already registered" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.transaction(async (tx) => {
      const createdUser = await insertAndSelect<typeof usersTable.$inferSelect>(
        tx,
        usersTable,
        { email, passwordHash, name, phone, country },
      );

      // Wallet identity includes country, so every supported fiat jurisdiction
      // gets its own balance; USDT remains the global ZZ wallet.
      await tx.insert(walletsTable).values([
        { userId: createdUser.id, currency: "XAF", balance: "0", country: "CM" },
        { userId: createdUser.id, currency: "XAF", balance: "0", country: "CG" },
        { userId: createdUser.id, currency: "XAF", balance: "0", country: "GA" },
        { userId: createdUser.id, currency: "XOF", balance: "0", country: "BJ" },
        { userId: createdUser.id, currency: "XOF", balance: "0", country: "BF" },
        { userId: createdUser.id, currency: "XOF", balance: "0", country: "CI" },
        { userId: createdUser.id, currency: "GMD", balance: "0", country: "GM" },
        { userId: createdUser.id, currency: "GNF", balance: "0", country: "GN" },
        { userId: createdUser.id, currency: "XOF", balance: "0", country: "ML" },
        { userId: createdUser.id, currency: "XOF", balance: "0", country: "SN" },
        { userId: createdUser.id, currency: "XOF", balance: "0", country: "TG" },
        { userId: createdUser.id, currency: "CDF", balance: "0", country: "CD" },
        { userId: createdUser.id, currency: "USDT", balance: "0", country: "ZZ" },
      ]);
      return createdUser;
    });

    const token = signToken(user.id, user.passwordHash);
    req.log.info({ userId: user.id, email: user.email }, "User registered");
    await createAdminNotification(
      "USER_REGISTERED",
      "Nouvel utilisateur inscrit",
      `${user.name ?? "Utilisateur"} · ${user.email} · ${user.country ?? country}`,
    );

    res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone ?? null,
        country: user.country ?? null,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Registration error");
    const detail = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: "InternalError", message: `Registration failed: ${detail}` });
  }
});

router.post("/bootstrap-admin", authRateLimit, authMiddleware, async (req: AuthRequest, res) => {
  const parse = adminBootstrapSchema.safeParse(req.body);
  const bootstrapEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const bootstrapSecret = process.env.ADMIN_BOOTSTRAP_SECRET;

  if (!bootstrapEmail || !bootstrapSecret || bootstrapSecret.length < 32) {
    res.status(503).json({ error: "Unavailable", message: "La récupération administrateur n'est pas configurée." });
    return;
  }
  if (!parse.success || !matchesAdminBootstrapSecret(parse.data.secret, bootstrapSecret)) {
    res.status(401).json({ error: "Unauthorized", message: "Clé de récupération invalide." });
    return;
  }

  try {
    const [currentUser] = await db
      .select({ id: usersTable.id, email: usersTable.email, role: usersTable.role, status: usersTable.status })
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);

    if (!currentUser || currentUser.email.trim().toLowerCase() !== bootstrapEmail || currentUser.status !== "ACTIVE") {
      res.status(403).json({ error: "Forbidden", message: "Ce compte n'est pas autorisé à effectuer cette récupération." });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [usedMarker] = await tx
        .select({ key: platformConfigTable.key })
        .from(platformConfigTable)
        .where(eq(platformConfigTable.key, adminBootstrapMarker))
        .limit(1);
      if (usedMarker) return "used" as const;

      const [existingAdmin] = await tx
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.role, "ADMIN"))
        .limit(1);
      if (existingAdmin) return "admin_exists" as const;

      await tx
        .update(usersTable)
        .set({ role: "ADMIN", updatedAt: new Date() })
        .where(and(
          eq(usersTable.id, currentUser.id),
          eq(usersTable.role, "USER"),
          sql`lower(${usersTable.email}) = ${bootstrapEmail}`,
        ));
      const [promoted] = await tx
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(and(eq(usersTable.id, currentUser.id), eq(usersTable.role, "ADMIN")))
        .limit(1);
      if (!promoted) return "not_eligible" as const;

      const markerInserted = await insertIfAbsent(
        tx,
        platformConfigTable,
        { key: adminBootstrapMarker, value: String(currentUser.id), updatedAt: new Date() },
        platformConfigTable.key,
      );
      if (!markerInserted) throw new Error("Admin bootstrap was already consumed");

      return "success" as const;
    });

    if (result !== "success") {
      res.status(409).json({
        error: "Conflict",
        message: result === "admin_exists"
          ? "Un administrateur existe déjà; la récupération est désactivée."
          : "Cette récupération a déjà été utilisée ou n'est plus disponible.",
      });
      return;
    }

    req.log.warn({ userId: currentUser.id }, "One-time admin recovery completed");
    res.json({ success: true, role: "ADMIN", message: "Accès administrateur activé." });
  } catch (err) {
    req.log.error({ err }, "Admin bootstrap error");
    res.status(500).json({ error: "InternalError", message: "La récupération administrateur a échoué." });
  }
});

router.post("/login", authRateLimit, requireTurnstile("login"), async (req, res) => {
  const parse = loginSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Invalid credentials format" });
    return;
  }

  const { email, password } = parse.data;

  try {
    if (!getJwtSecret()) {
      res.status(503).json({ error: "AuthUnavailable", message: "L’authentification n’est pas configurée de façon sécurisée." });
      return;
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (!user) {
      res.status(401).json({ error: "Unauthorized", message: "Invalid email or password" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      req.log.warn({ email }, "Failed login attempt");
      res.status(401).json({ error: "Unauthorized", message: "Invalid email or password" });
      return;
    }

    if (user.role !== "ADMIN" && await isMaintenanceEnabled()) {
      res.status(503).json({
        error: "MaintenanceMode",
        maintenance: true,
        message: MAINTENANCE_MESSAGE,
      });
      return;
    }

    if (user.status !== "ACTIVE") {
      req.log.warn({ email, userId: user.id }, "Inactive user attempted login");
      res.status(403).json({
        error: user.status === "BANNED" ? "Banned" : "AccountInactive",
        message: user.status === "BANNED"
          ? "Votre compte a été suspendu. Contactez le support."
          : "Ce compte n’est pas actif. Contactez le support.",
      });
      return;
    }

    const token = signToken(user.id, user.passwordHash);
    req.log.info({ userId: user.id }, "User logged in");

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone ?? null,
        country: user.country ?? null,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Login error");
    res.status(500).json({ error: "InternalError", message: "Login failed" });
  }
});

router.get("/me", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "NotFound", message: "User not found" });
      return;
    }

    if ((user as any).status === "BANNED") {
      res.status(403).json({ error: "Banned", message: "Votre compte a été suspendu. Contactez le support." });
      return;
    }

    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone ?? null,
      country: user.country ?? null,
      role: user.role,
      status: (user as any).status ?? "ACTIVE",
      webhookUrl: (user as any).webhookUrl ?? null,
      createdAt: user.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Get me error");
    res.status(500).json({ error: "InternalError", message: "Failed to fetch user" });
  }
});

// PUT /auth/password — change password
router.put("/password", authRateLimit, authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(8, "Le nouveau mot de passe doit comporter au moins 8 caractères"),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Données invalides" });
    return;
  }

  const { currentPassword, newPassword } = parse.data;

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    if (!user) {
      res.status(404).json({ error: "NotFound", message: "Utilisateur introuvable" });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Unauthorized", message: "Mot de passe actuel incorrect" });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await db.update(usersTable).set({ passwordHash: newHash }).where(eq(usersTable.id, req.userId!));

    req.log.info({ userId: req.userId }, "Password changed");
    res.json({ success: true, message: "Mot de passe mis à jour avec succès" });
  } catch (err) {
    req.log.error({ err }, "Password change error");
    res.status(500).json({ error: "InternalError", message: "Échec de la mise à jour du mot de passe" });
  }
});

// PATCH /auth/profile — update webhook URL
router.patch("/profile", authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    webhookUrl: z.string().url("URL invalide").or(z.literal("")).optional(),
  });
  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message });
    return;
  }
  const { webhookUrl } = parse.data;
  if (webhookUrl && !(await isSafeWebhookTarget(webhookUrl))) {
    res.status(400).json({
      error: "ValidationError",
      message: "L’URL webhook doit utiliser HTTPS et pointer vers une adresse publique.",
    });
    return;
  }
  try {
    await db.update(usersTable)
      .set({ webhookUrl: webhookUrl === "" ? null : (webhookUrl ?? null), updatedAt: new Date() })
      .where(eq(usersTable.id, req.userId!));
    res.json({ success: true, message: "Profil mis à jour." });
  } catch (err) {
    req.log.error({ err }, "Profile update error");
    res.status(500).json({ error: "InternalError", message: "Échec de la mise à jour." });
  }
});

// DELETE /auth/account — delete account
router.delete("/account", authRateLimit, authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    password: z.string().min(1, "Mot de passe requis pour confirmer la suppression"),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Mot de passe requis" });
    return;
  }

  const { password } = parse.data;

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    if (!user) {
      res.status(404).json({ error: "NotFound", message: "Utilisateur introuvable" });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Unauthorized", message: "Mot de passe incorrect" });
      return;
    }

    await db.delete(usersTable).where(eq(usersTable.id, req.userId!));

    req.log.info({ userId: req.userId }, "Account deleted");
    res.json({ success: true, message: "Compte supprimé avec succès" });
  } catch (err) {
    req.log.error({ err }, "Account deletion error");
    res.status(500).json({ error: "InternalError", message: "Échec de la suppression du compte" });
  }
});

export default router;
