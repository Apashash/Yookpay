import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db, insertAndSelect, insertIfAbsent } from "@workspace/db";
import { adminMfaTable, authTokensTable, platformConfigTable, usersTable, walletsTable } from "@workspace/db/schema";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import {
  authMiddleware,
  getJwtSecret,
  isSessionBoundToPassword,
  signAdminMfaSetupToken,
  signToken,
  type AuthRequest,
} from "../middlewares/authMiddleware";
import { clearAuthCookies, setAuthSessionCookie } from "../lib/authCookies";
import { authRateLimit } from "../middlewares/rateLimitMiddleware";
import { requireTurnstile } from "../middlewares/turnstileMiddleware";
import { isMaintenanceEnabled, MAINTENANCE_MESSAGE } from "../lib/maintenance";
import { createAdminNotification } from "../lib/notify";
import { isSafeWebhookTarget } from "../lib/secureWebhookTarget";
import { isEmailConfigured, sendAuthEmail } from "../lib/email";
import {
  createRecoveryCodes,
  createTotpSecret,
  createTotpUri,
  decryptTotpSecret,
  encryptTotpSecret,
  getTotpEncryptionKey,
  hashRecoveryCode,
  verifyTotpCode,
} from "../lib/adminTotp";
import { z } from "zod";

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(12, "Le mot de passe doit comporter au moins 12 caractères"),
  name: z.string().min(1),
  phone: z.string().min(6, "Numéro invalide"),
  country: z.enum(["CM", "SN", "CD", "BJ", "BF", "CG", "CI", "GA", "GM", "GN", "ML", "TG"]),
  turnstileToken: z.string().min(1).max(2048),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  turnstileToken: z.string().min(1).max(2048),
  totpCode: z.string().max(32).optional(),
});

const adminBootstrapSchema = z.object({
  secret: z.string().min(32).max(256),
});

const adminBootstrapMarker = "admin_bootstrap_used";
const EMAIL_VERIFICATION_TTL_MS = 30 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

function hashAuthToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function createAuthToken(): string {
  return randomBytes(32).toString("base64url");
}

function publicUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone ?? null,
    country: user.country ?? null,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}

async function issueEmailToken(userId: number, purpose: "EMAIL_VERIFY" | "PASSWORD_RESET"): Promise<string> {
  const token = createAuthToken();
  const expiresAt = new Date(Date.now() + (purpose === "EMAIL_VERIFY" ? EMAIL_VERIFICATION_TTL_MS : PASSWORD_RESET_TTL_MS));
  await db.delete(authTokensTable)
    .where(and(eq(authTokensTable.userId, userId), eq(authTokensTable.purpose, purpose)));
  await db.insert(authTokensTable).values({
    userId,
    purpose,
    tokenHash: hashAuthToken(token),
    expiresAt,
  });
  return token;
}

function readRecoveryHashes(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.every((item) => typeof item === "string") ? parsed : [];
  } catch {
    return [];
  }
}

async function consumeAdminRecoveryCode(userId: number, code: string): Promise<boolean> {
  const targetHash = hashRecoveryCode(code);
  return db.transaction(async (tx) => {
    const [mfa] = await tx
      .select({ recoveryCodes: adminMfaTable.recoveryCodes })
      .from(adminMfaTable)
      .where(eq(adminMfaTable.userId, userId))
      .limit(1)
      .for("update");
    if (!mfa) return false;
    const hashes = readRecoveryHashes(mfa.recoveryCodes);
    const index = hashes.indexOf(targetHash);
    if (index < 0) return false;
    hashes.splice(index, 1);
    await tx.update(adminMfaTable)
      .set({ recoveryCodes: JSON.stringify(hashes), updatedAt: new Date() })
      .where(eq(adminMfaTable.userId, userId));
    return true;
  });
}

async function getOrCreateAdminTotpSecret(userId: number): Promise<string> {
  if (!getTotpEncryptionKey()) throw new Error("Admin TOTP encryption key is not configured");

  const encryptedCandidate = encryptTotpSecret(createTotpSecret());
  await db.insert(adminMfaTable)
    .values({ userId, secretEncrypted: encryptedCandidate })
    .onDuplicateKeyUpdate({ set: { updatedAt: new Date() } });

  let [record] = await db.select().from(adminMfaTable)
    .where(eq(adminMfaTable.userId, userId))
    .limit(1);
  if (!record) throw new Error("Could not initialize administrator MFA");
  if (!record.secretEncrypted) {
    await db.update(adminMfaTable)
      .set({ secretEncrypted: encryptedCandidate, updatedAt: new Date() })
      .where(and(eq(adminMfaTable.userId, userId), isNull(adminMfaTable.secretEncrypted)));
    [record] = await db.select().from(adminMfaTable)
      .where(eq(adminMfaTable.userId, userId))
      .limit(1);
  }
  if (!record?.secretEncrypted) throw new Error("Could not initialize administrator MFA");
  return decryptTotpSecret(record.secretEncrypted);
}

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

  const { password, name, phone, country } = parse.data;
  const email = parse.data.email.trim().toLowerCase();

  try {
    if (!getJwtSecret()) {
      res.status(503).json({ error: "AuthUnavailable", message: "L’authentification n’est pas configurée de façon sécurisée." });
      return;
    }
    if (!isEmailConfigured()) {
      res.status(503).json({ error: "EmailUnavailable", message: "L’envoi des emails de vérification n’est pas configuré." });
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
        { email, passwordHash, name, phone, country, emailVerifiedAt: null },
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

    const verificationToken = await issueEmailToken(user.id, "EMAIL_VERIFY");
    try {
      await sendAuthEmail(user.email, "verify", verificationToken);
    } catch (err) {
      req.log.error({ err, userId: user.id }, "Verification email delivery failed");
      res.status(503).json({ error: "EmailUnavailable", message: "L’email n’a pas pu être envoyé. Réessayez plus tard." });
      return;
    }
    req.log.info({ userId: user.id }, "User registered; email verification pending");
    await createAdminNotification(
      "USER_REGISTERED",
      "Nouvel utilisateur inscrit",
      `${user.name ?? "Utilisateur"} · ${user.email} · ${user.country ?? country}`,
    );

    res.status(202).json({
      message: "Vérifiez votre adresse email pour activer votre compte.",
    });
  } catch (err) {
    req.log.error({ err }, "Registration error");
    res.status(500).json({ error: "InternalError", message: "L’inscription a échoué." });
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
    clearAuthCookies(req, res);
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

  const { password, totpCode } = parse.data;
  const email = parse.data.email.trim().toLowerCase();

  try {
    if (!getJwtSecret()) {
      res.status(503).json({ error: "AuthUnavailable", message: "L’authentification n’est pas configurée de façon sécurisée." });
      return;
    }
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
    if (!user) {
      res.status(401).json({ error: "Unauthorized", message: "Email ou mot de passe incorrect." });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      req.log.warn("Failed login attempt");
      res.status(401).json({ error: "Unauthorized", message: "Email ou mot de passe incorrect." });
      return;
    }

    if (user.status !== "ACTIVE") {
      req.log.warn({ userId: user.id }, "Inactive user attempted login");
      res.status(403).json({
        error: user.status === "BANNED" ? "Banned" : "AccountInactive",
        message: user.status === "BANNED"
          ? "Votre compte a été suspendu. Contactez le support."
          : "Ce compte n’est pas actif. Contactez le support.",
      });
      return;
    }

    if (!user.emailVerifiedAt) {
      res.status(403).json({
        error: "EmailNotVerified",
        message: "Confirmez votre adresse email avant de vous connecter.",
      });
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

    if (user.role === "ADMIN") {
      if (!getTotpEncryptionKey()) {
        res.status(503).json({
          error: "AdminMfaUnavailable",
          message: "La clé de chiffrement de la 2FA administrateur n’est pas configurée.",
        });
        return;
      }

      const [mfa] = await db.select().from(adminMfaTable)
        .where(eq(adminMfaTable.userId, user.id))
        .limit(1);
      if (!mfa?.enabledAt) {
        const secret = await getOrCreateAdminTotpSecret(user.id);
        res.json({
          mfaSetupRequired: true,
          setupToken: signAdminMfaSetupToken(user.id, user.passwordHash),
          secret,
          otpauthUri: createTotpUri(secret, user.email),
          email: user.email,
        });
        return;
      }

      if (!totpCode) {
        res.json({ mfaRequired: true });
        return;
      }

      let mfaValid = false;
      try {
        mfaValid = Boolean(
          mfa.secretEncrypted &&
          verifyTotpCode(decryptTotpSecret(mfa.secretEncrypted), totpCode),
        );
      } catch (err) {
        req.log.error({ err, userId: user.id }, "Admin MFA secret could not be verified");
        res.status(503).json({ error: "AdminMfaUnavailable", message: "La 2FA administrateur est indisponible." });
        return;
      }
      if (!mfaValid && totpCode.length <= 64) {
        mfaValid = await consumeAdminRecoveryCode(user.id, totpCode);
      }
      if (!mfaValid) {
        res.status(401).json({ error: "InvalidMfaCode", message: "Code de validation invalide." });
        return;
      }
    }

    setAuthSessionCookie(req, res, signToken(user.id, user.passwordHash));
    req.log.info({ userId: user.id }, "User logged in");
    res.json({ user: publicUser(user) });
  } catch (err) {
    req.log.error({ err }, "Login error");
    res.status(500).json({ error: "InternalError", message: "La connexion a échoué." });
  }
});

router.post("/admin-mfa/enable", authRateLimit, async (req, res) => {
  const parse = z.object({
    setupToken: z.string().min(1).max(4096),
    code: z.string().min(6).max(32),
  }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Code 2FA invalide." });
    return;
  }

  const secret = getJwtSecret();
  if (!secret || !getTotpEncryptionKey()) {
    res.status(503).json({ error: "AdminMfaUnavailable", message: "La configuration 2FA administrateur est incomplète." });
    return;
  }

  try {
    const payload = jwt.verify(parse.data.setupToken, secret, { algorithms: ["HS256"] }) as {
      userId?: number;
      session?: string;
      purpose?: string;
    };
    if (
      !Number.isSafeInteger(payload.userId) ||
      payload.purpose !== "ADMIN_TOTP_SETUP" ||
      !payload.session
    ) {
      res.status(401).json({ error: "Unauthorized", message: "Session d’activation 2FA invalide." });
      return;
    }

    const [user] = await db.select().from(usersTable)
      .where(eq(usersTable.id, payload.userId!))
      .limit(1);
    if (
      !user ||
      user.role !== "ADMIN" ||
      user.status !== "ACTIVE" ||
      !user.emailVerifiedAt ||
      !isSessionBoundToPassword(payload.session, user.passwordHash, secret)
    ) {
      res.status(401).json({ error: "Unauthorized", message: "Session d’activation 2FA expirée." });
      return;
    }

    const [mfa] = await db.select().from(adminMfaTable)
      .where(eq(adminMfaTable.userId, user.id))
      .limit(1);
    if (!mfa?.secretEncrypted || mfa.enabledAt) {
      res.status(409).json({ error: "Conflict", message: "Cette activation 2FA n’est plus disponible." });
      return;
    }

    const totpSecret = decryptTotpSecret(mfa.secretEncrypted);
    if (!verifyTotpCode(totpSecret, parse.data.code)) {
      res.status(401).json({ error: "InvalidMfaCode", message: "Le code de l’application n’est pas valide." });
      return;
    }

    const recovery = createRecoveryCodes();
    await db.update(adminMfaTable).set({
      enabledAt: new Date(),
      recoveryCodes: JSON.stringify(recovery.hashes),
      updatedAt: new Date(),
    }).where(and(eq(adminMfaTable.userId, user.id), isNull(adminMfaTable.enabledAt)));

    const [updatedMfa] = await db.select({ enabledAt: adminMfaTable.enabledAt })
      .from(adminMfaTable)
      .where(eq(adminMfaTable.userId, user.id))
      .limit(1);
    if (!updatedMfa?.enabledAt) {
      res.status(409).json({ error: "Conflict", message: "La 2FA n’a pas pu être activée." });
      return;
    }

    setAuthSessionCookie(req, res, signToken(user.id, user.passwordHash));
    req.log.warn({ userId: user.id }, "Administrator enabled MFA");
    res.json({ user: publicUser(user), recoveryCodes: recovery.codes });
  } catch (err) {
    req.log.warn({ err }, "Admin MFA enrollment rejected");
    res.status(401).json({ error: "Unauthorized", message: "Session d’activation 2FA invalide ou expirée." });
  }
});

router.post("/session/migrate", authRateLimit, async (req, res) => {
  const authorization = req.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  const secret = getJwtSecret();
  if (!token || !secret) {
    res.status(401).json({ error: "Unauthorized", message: "Session invalide." });
    return;
  }

  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as {
      userId?: number;
      session?: string;
      purpose?: string;
    };
    if (
      !Number.isSafeInteger(payload.userId) ||
      !payload.session ||
      payload.purpose ||
      token.length > 4096
    ) {
      res.status(401).json({ error: "Unauthorized", message: "Session invalide." });
      return;
    }
    const [user] = await db.select().from(usersTable)
      .where(eq(usersTable.id, payload.userId!))
      .limit(1);
    if (
      !user ||
      user.status !== "ACTIVE" ||
      !user.emailVerifiedAt ||
      !isSessionBoundToPassword(payload.session, user.passwordHash, secret) ||
      user.role === "ADMIN"
    ) {
      res.status(401).json({
        error: "ReauthenticationRequired",
        message: "Reconnectez-vous pour activer les nouvelles protections de session.",
      });
      return;
    }
    setAuthSessionCookie(req, res, token);
    res.json({ user: publicUser(user) });
  } catch {
    res.status(401).json({ error: "Unauthorized", message: "Session invalide ou expirée." });
  }
});

router.post("/logout", (_req, res) => {
  clearAuthCookies(_req, res);
  res.json({ success: true });
});

router.post("/verify-email", authRateLimit, async (req, res) => {
  const parse = z.object({ token: z.string().min(32).max(128) }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "InvalidToken", message: "Lien de vérification invalide ou expiré." });
    return;
  }

  try {
    const now = new Date();
    const verified = await db.transaction(async (tx) => {
      const [record] = await tx.select().from(authTokensTable)
        .where(and(
          eq(authTokensTable.tokenHash, hashAuthToken(parse.data.token)),
          eq(authTokensTable.purpose, "EMAIL_VERIFY"),
          gt(authTokensTable.expiresAt, now),
        ))
        .limit(1)
        .for("update");
      if (!record) return false;
      await tx.update(usersTable)
        .set({ emailVerifiedAt: now, updatedAt: now })
        .where(eq(usersTable.id, record.userId));
      await tx.delete(authTokensTable).where(eq(authTokensTable.id, record.id));
      return true;
    });
    if (!verified) {
      res.status(400).json({ error: "InvalidToken", message: "Lien de vérification invalide ou expiré." });
      return;
    }
    res.json({ success: true, message: "Adresse email confirmée. Vous pouvez vous connecter." });
  } catch (err) {
    req.log.error({ err }, "Email verification failed");
    res.status(500).json({ error: "InternalError", message: "La vérification de l’email a échoué." });
  }
});

router.post("/email-verification/resend", authRateLimit, requireTurnstile("email"), async (req, res) => {
  const parse = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Adresse email invalide." });
    return;
  }
  if (!isEmailConfigured()) {
    res.status(503).json({ error: "EmailUnavailable", message: "L’envoi des emails n’est pas configuré." });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable)
      .where(eq(usersTable.email, parse.data.email.trim().toLowerCase()))
      .limit(1);
    if (user && !user.emailVerifiedAt && user.status === "ACTIVE") {
      const token = await issueEmailToken(user.id, "EMAIL_VERIFY");
      try {
        await sendAuthEmail(user.email, "verify", token);
      } catch (err) {
        req.log.error({ err, userId: user.id }, "Verification email resend failed");
      }
    }
    res.status(202).json({ message: "Si le compte doit être vérifié, un email sera envoyé." });
  } catch (err) {
    req.log.error({ err }, "Verification email resend request failed");
    res.status(202).json({ message: "Si le compte doit être vérifié, un email sera envoyé." });
  }
});

router.post("/password-reset/request", authRateLimit, requireTurnstile("password-reset"), async (req, res) => {
  const parse = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Adresse email invalide." });
    return;
  }
  if (!isEmailConfigured()) {
    res.status(503).json({ error: "EmailUnavailable", message: "L’envoi des emails n’est pas configuré." });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable)
      .where(eq(usersTable.email, parse.data.email.trim().toLowerCase()))
      .limit(1);
    if (user && user.status === "ACTIVE") {
      const token = await issueEmailToken(user.id, "PASSWORD_RESET");
      try {
        await sendAuthEmail(user.email, "password-reset", token);
      } catch (err) {
        req.log.error({ err, userId: user.id }, "Password reset email delivery failed");
      }
    }
    res.status(202).json({ message: "Si cette adresse correspond à un compte, un email de réinitialisation sera envoyé." });
  } catch (err) {
    req.log.error({ err }, "Password reset request failed");
    res.status(202).json({ message: "Si cette adresse correspond à un compte, un email de réinitialisation sera envoyé." });
  }
});

router.post("/password-reset/confirm", authRateLimit, requireTurnstile("password-reset"), async (req, res) => {
  const parse = z.object({
    token: z.string().min(32).max(128),
    password: z.string().min(12, "Le mot de passe doit comporter au moins 12 caractères").max(128),
  }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Données invalides." });
    return;
  }

  try {
    const passwordHash = await bcrypt.hash(parse.data.password, 10);
    const now = new Date();
    const reset = await db.transaction(async (tx) => {
      const [record] = await tx.select().from(authTokensTable)
        .where(and(
          eq(authTokensTable.tokenHash, hashAuthToken(parse.data.token)),
          eq(authTokensTable.purpose, "PASSWORD_RESET"),
          gt(authTokensTable.expiresAt, now),
        ))
        .limit(1)
        .for("update");
      if (!record) return false;
      await tx.update(usersTable)
        .set({ passwordHash, updatedAt: now })
        .where(eq(usersTable.id, record.userId));
      await tx.delete(authTokensTable).where(eq(authTokensTable.userId, record.userId));
      return true;
    });
    if (!reset) {
      res.status(400).json({ error: "InvalidToken", message: "Lien de réinitialisation invalide ou expiré." });
      return;
    }
    clearAuthCookies(req, res);
    res.json({ success: true, message: "Mot de passe modifié. Reconnectez-vous." });
  } catch (err) {
    req.log.error({ err }, "Password reset confirmation failed");
    res.status(500).json({ error: "InternalError", message: "La réinitialisation a échoué." });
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
    newPassword: z.string().min(12, "Le nouveau mot de passe doit comporter au moins 12 caractères"),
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

    clearAuthCookies(req, res);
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

    clearAuthCookies(req, res);
    req.log.info({ userId: req.userId }, "Account deleted");
    res.json({ success: true, message: "Compte supprimé avec succès" });
  } catch (err) {
    req.log.error({ err }, "Account deletion error");
    res.status(500).json({ error: "InternalError", message: "Échec de la suppression du compte" });
  }
});

export default router;
