import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { timingSafeEqual } from "node:crypto";
import { db, insertAndSelect, insertIfAbsent } from "@workspace/db";
import {
  adminMfaTable,
  authSessionsTable,
  authTokensTable,
  kycDocumentsTable,
  kycProfilesTable,
  platformConfigTable,
  usersTable,
  walletsTable,
} from "@workspace/db/schema";
import { and, desc, eq, gte, gt, inArray, isNull, lt, sql } from "drizzle-orm";
import {
  authMiddleware,
  getJwtSecret,
  isSessionBoundToPassword,
  signAdminMfaSetupToken,
  signToken,
  type AuthRequest,
} from "../middlewares/authMiddleware";
import { clearAuthCookies, getRequestSessionToken, setAuthSessionCookie } from "../lib/authCookies";
import { createAuthSessionRecord, revokeAuthSessionFromToken } from "../lib/authSessions";
import {
  accountSecurityRequestRateLimit,
  authRateLimit,
  passwordResetCompleteRateLimit,
  passwordResetRequestRateLimit,
} from "../middlewares/rateLimitMiddleware";
import { requireTurnstile } from "../middlewares/turnstileMiddleware";
import { isMaintenanceEnabled, MAINTENANCE_MESSAGE } from "../lib/maintenance";
import { createAdminNotification } from "../lib/notify";
import { formatRegistrationAdminNotification } from "../lib/registrationAdminNotification";
import {
  deleteKycR2Reference,
  fromKycR2StorageReference,
} from "../lib/kycR2Storage";
import {
  getWebhookSigningSecretForMerchant,
  getWebhookSigningSecret,
  isSafeWebhookTarget,
} from "../lib/secureWebhookTarget";
import { generateAccountNumber, isAccountNumberDuplicateError } from "../lib/accountNumber";
import {
  ACCOUNT_SECURITY_CODE_TTL_MS,
  ACCOUNT_SECURITY_PURPOSES,
  createAccountSecurityCode,
  hashAccountSecurityCode,
  isAccountSecurityEmailConfigured,
  sendAccountSecurityCodeEmail,
  verifyAccountSecurityCode,
  type AccountSecurityAction,
} from "../lib/accountSecurity";
import {
  createRecoveryCodes,
  createTotpSecret,
  createTotpUri,
  decryptTotpSecret,
  encryptTotpSecret,
  getAdminMfaLoginMode,
  getTotpEncryptionKey,
  hashRecoveryCode,
  verifyTotpCode,
} from "../lib/adminTotp";
import {
  buildPasswordResetUrl,
  createPasswordResetCode,
  createPasswordResetToken,
  hashPasswordResetCode,
  hashPasswordResetToken,
  isPasswordResetEmailConfigured,
  PASSWORD_RESET_ATTEMPT_PURPOSE,
  PASSWORD_RESET_LINK_FAILED_PURPOSE,
  PASSWORD_RESET_LINK_OLD_PURPOSE,
  PASSWORD_RESET_LINK_PURPOSE,
  PASSWORD_RESET_LINK_USED_PURPOSE,
  PASSWORD_RESET_PURPOSE,
  PASSWORD_RESET_TOKEN_TTL_MS,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
} from "../lib/passwordReset";
import { z } from "zod";

const router = Router();
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Le mot de passe doit comporter au moins 6 caractères"),
  name: z.string().min(1),
  phone: z.string().min(6, "Numéro invalide"),
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Code pays invalide"),
  turnstileToken: z.string().min(1).max(2048),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  turnstileToken: z.string().min(1).max(2048),
  totpCode: z.string().max(32).optional(),
});

const passwordResetRequestSchema = z.object({
  email: z.string().email().max(254),
  turnstileToken: z.string().min(1).max(2048),
});

const passwordResetVerifySchema = z.object({
  email: z.string().email().max(254),
  code: z.string().regex(/^\d{6}$/),
});

const passwordResetLinkResolveSchema = z.object({
  linkToken: z.string().regex(/^[A-Za-z0-9_-]{40,128}$/),
});

const passwordResetCompleteSchema = z.object({
  token: z.string().min(32).max(128).optional(),
  email: z.string().email().max(254).optional(),
  code: z.string().regex(/^\d{6}$/).optional(),
  newPassword: z
    .string()
    .min(6, "Le mot de passe doit comporter au moins 6 caractères")
    .max(72, "Le mot de passe ne peut pas dépasser 72 caractères")
    .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
      message: "Le mot de passe ne peut pas dépasser 72 octets.",
    }),
}).refine(
  ({ token, email, code }) =>
    token ? !email && !code : Boolean(email && code),
  { message: "Fournissez un lien valide ou une adresse email et un code à 6 chiffres." },
);

const passwordResetRequestHistoryPurposes = [
  PASSWORD_RESET_PURPOSE,
  "PASSWORD_RESET_OLD",
  "PASSWORD_RESET_USED",
  "PASSWORD_RESET_FAILED",
] as const;
const passwordResetCleanupPurposes = [
  ...passwordResetRequestHistoryPurposes,
  PASSWORD_RESET_ATTEMPT_PURPOSE,
  PASSWORD_RESET_LINK_PURPOSE,
  PASSWORD_RESET_LINK_OLD_PURPOSE,
  PASSWORD_RESET_LINK_USED_PURPOSE,
  PASSWORD_RESET_LINK_FAILED_PURPOSE,
] as const;

const passwordResetGenericMessage =
  "Si cette adresse est associée à un compte, un code à 6 chiffres et un lien seront envoyés.";

const adminBootstrapSchema = z.object({
  secret: z.string().min(32).max(256),
});

const adminBootstrapMarker = "admin_bootstrap_used";

function publicUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    accountNumber: user.accountNumber,
    email: user.email,
    name: user.name,
    phone: user.phone ?? null,
    country: user.country ?? null,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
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
      let createdUser: typeof usersTable.$inferSelect | null = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const accountNumber = generateAccountNumber();
        try {
          createdUser = await insertAndSelect<typeof usersTable.$inferSelect>(
            tx,
            usersTable,
            { accountNumber, email, passwordHash, name, phone, country },
          );
          break;
        } catch (err) {
          if (!isAccountNumberDuplicateError(err)) throw err;
        }
      }
      if (!createdUser) throw new Error("Could not issue a unique account number");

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

    req.log.info({ userId: user.id }, "User registered");
    await createAdminNotification(
      "USER_REGISTERED",
      "Nouvel utilisateur inscrit",
      formatRegistrationAdminNotification({
        name: user.name,
        email: user.email,
        phone: user.phone,
        country: user.country ?? country,
      }),
    );

    res.status(201).json({ message: "Votre compte est actif. Vous pouvez vous connecter." });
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

      await tx.delete(authSessionsTable).where(eq(authSessionsTable.userId, currentUser.id));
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

    if (user.role !== "ADMIN" && await isMaintenanceEnabled()) {
      res.status(503).json({
        error: "MaintenanceMode",
        maintenance: true,
        message: MAINTENANCE_MESSAGE,
      });
      return;
    }

    if (user.role === "ADMIN") {
      const [mfa] = await db.select().from(adminMfaTable)
        .where(eq(adminMfaTable.userId, user.id))
        .limit(1);
      const encryptionKeyConfigured = Boolean(getTotpEncryptionKey());
      const mfaMode = getAdminMfaLoginMode(Boolean(mfa?.enabledAt), encryptionKeyConfigured);

      if (mfaMode === "verify" && !encryptionKeyConfigured) {
        res.status(503).json({
          error: "AdminMfaUnavailable",
          message: "La clé de chiffrement de la 2FA administrateur n’est pas configurée.",
        });
        return;
      }

      if (mfaMode === "setup") {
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

      if (mfaMode === "verify" && !totpCode) {
        res.json({ mfaRequired: true });
        return;
      }

      if (mfaMode === "verify") {
        let mfaValid = false;
        try {
          mfaValid = Boolean(
            mfa?.secretEncrypted &&
            verifyTotpCode(decryptTotpSecret(mfa.secretEncrypted), totpCode!),
          );
        } catch (err) {
          req.log.error({ err, userId: user.id }, "Admin MFA secret could not be verified");
          res.status(503).json({ error: "AdminMfaUnavailable", message: "La 2FA administrateur est indisponible." });
          return;
        }
        if (!mfaValid && totpCode!.length <= 64) {
          mfaValid = await consumeAdminRecoveryCode(user.id, totpCode!);
        }
        if (!mfaValid) {
          res.status(401).json({ error: "InvalidMfaCode", message: "Code de validation invalide." });
          return;
        }
      }
    }

    const sessionId = await createAuthSessionRecord(user.id);
    setAuthSessionCookie(req, res, signToken(user.id, user.passwordHash, sessionId));
    req.log.info({ userId: user.id }, "User logged in");
    res.json({ user: publicUser(user) });
  } catch (err) {
    req.log.error({ err }, "Login error");
    res.status(500).json({ error: "InternalError", message: "La connexion a échoué." });
  }
});

router.post(
  "/password/forgot",
  passwordResetRequestRateLimit,
  requireTurnstile("password-reset"),
  async (req, res) => {
    const parse = passwordResetRequestSchema.safeParse(req.body);
    if (!parse.success) {
      res.status(400).json({ error: "ValidationError", message: "Adresse email invalide." });
      return;
    }

    try {
      if (!isPasswordResetEmailConfigured()) {
        req.log.error("Password reset email is not configured");
        res.status(503).json({
          error: "PasswordResetUnavailable",
          message: "La récupération par email n’est pas encore configurée. Contactez le support.",
        });
        return;
      }
      try {
        buildPasswordResetUrl("000000");
      } catch {
        req.log.error("Password reset base URL is invalid");
        res.status(503).json({
          error: "PasswordResetUnavailable",
          message: "La récupération par email n’est pas encore configurée. Contactez le support.",
        });
        return;
      }

      const email = parse.data.email.trim().toLowerCase();
      const [candidate] = await db.select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, email))
        .limit(1);
      if (!candidate) {
        res.status(202).json({ message: passwordResetGenericMessage });
        return;
      }

      const issuance = await db.transaction(async (tx) => {
        const [user] = await tx.select({
          id: usersTable.id,
          email: usersTable.email,
          status: usersTable.status,
        })
          .from(usersTable)
          .where(eq(usersTable.id, candidate.id))
          .limit(1)
          .for("update");
        if (!user || user.status !== "ACTIVE") return null;

        const now = new Date();
        const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
        await tx.delete(authTokensTable).where(and(
          eq(authTokensTable.userId, user.id),
          inArray(authTokensTable.purpose, passwordResetCleanupPurposes),
          lt(authTokensTable.createdAt, oneHourAgo),
        ));

        const recentRequests = await tx.select({
          id: authTokensTable.id,
          createdAt: authTokensTable.createdAt,
        })
          .from(authTokensTable)
          .where(and(
            eq(authTokensTable.userId, user.id),
            inArray(authTokensTable.purpose, passwordResetRequestHistoryPurposes),
            gt(authTokensTable.createdAt, oneHourAgo),
          ))
          .orderBy(desc(authTokensTable.createdAt))
          .limit(5);
        const hasRecentRequest = recentRequests.some(
          (request) => now.getTime() - request.createdAt.getTime() < 60 * 1000,
        );
        if (recentRequests.length >= 5 || hasRecentRequest) return null;

        const code = createPasswordResetCode();
        const tokenHash = hashPasswordResetCode(code, user.id);
        const linkToken = createPasswordResetToken();
        const linkTokenHash = hashPasswordResetToken(linkToken);
        await tx.update(authTokensTable)
          .set({ purpose: "PASSWORD_RESET_OLD" })
          .where(and(
            eq(authTokensTable.userId, user.id),
            eq(authTokensTable.purpose, PASSWORD_RESET_PURPOSE),
          ));
        await tx.update(authTokensTable)
          .set({ purpose: PASSWORD_RESET_LINK_OLD_PURPOSE })
          .where(and(
            eq(authTokensTable.userId, user.id),
            eq(authTokensTable.purpose, PASSWORD_RESET_LINK_PURPOSE),
          ));
        await tx.insert(authTokensTable).values({
          userId: user.id,
          purpose: PASSWORD_RESET_PURPOSE,
          tokenHash,
          expiresAt: new Date(now.getTime() + PASSWORD_RESET_TOKEN_TTL_MS),
        });
        await tx.insert(authTokensTable).values({
          userId: user.id,
          purpose: PASSWORD_RESET_LINK_PURPOSE,
          tokenHash: linkTokenHash,
          expiresAt: new Date(now.getTime() + PASSWORD_RESET_TOKEN_TTL_MS),
        });
        return { email: user.email, code, tokenHash, linkToken, linkTokenHash };
      });

      if (issuance) {
        try {
          await sendPasswordResetEmail(
            issuance.email,
            buildPasswordResetUrl(issuance.code, undefined, undefined, issuance.linkToken),
            issuance.code,
          );
        } catch (error) {
          const mailError = error as { code?: string; status?: number };
          req.log.error(
            { code: mailError.code, status: mailError.status },
            "Password reset email delivery failed",
          );
          await db.update(authTokensTable)
            .set({ purpose: "PASSWORD_RESET_FAILED", expiresAt: new Date() })
            .where(eq(authTokensTable.tokenHash, issuance.tokenHash));
          await db.update(authTokensTable)
            .set({ purpose: PASSWORD_RESET_LINK_FAILED_PURPOSE, expiresAt: new Date() })
            .where(eq(authTokensTable.tokenHash, issuance.linkTokenHash));
        }
      }

      res.status(202).json({ message: passwordResetGenericMessage });
    } catch (err) {
      req.log.error({ err }, "Password reset request failed");
      res.status(500).json({
        error: "InternalError",
        message: "La demande de réinitialisation a échoué. Réessayez plus tard.",
      });
    }
  },
);

router.post("/password/verify", passwordResetCompleteRateLimit, async (req, res) => {
  const parse = passwordResetVerifySchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({
      error: "InvalidResetCode",
      message: "Ce code est invalide, expiré ou a déjà été utilisé. Vérifiez le code ou demandez-en un nouveau.",
    });
    return;
  }

  try {
    const email = parse.data.email.trim().toLowerCase();
    const valid = await db.transaction(async (tx) => {
      const [user] = await tx.select({
        id: usersTable.id,
        status: usersTable.status,
      })
        .from(usersTable)
        .where(eq(usersTable.email, email))
        .limit(1)
        .for("update");
      if (!user || user.status !== "ACTIVE") return false;

      const now = new Date();
      const [resetToken] = await tx.select()
        .from(authTokensTable)
        .where(and(
          eq(authTokensTable.userId, user.id),
          eq(authTokensTable.purpose, PASSWORD_RESET_PURPOSE),
          gt(authTokensTable.expiresAt, now),
        ))
        .orderBy(desc(authTokensTable.createdAt))
        .limit(1)
        .for("update");
      if (!resetToken) return false;

      if (verifyPasswordResetCode(parse.data.code, user.id, resetToken.tokenHash)) {
        return true;
      }

      const previousAttempts = await tx.select({ id: authTokensTable.id })
        .from(authTokensTable)
        .where(and(
          eq(authTokensTable.userId, user.id),
          eq(authTokensTable.purpose, PASSWORD_RESET_ATTEMPT_PURPOSE),
          gte(authTokensTable.createdAt, resetToken.createdAt),
          gt(authTokensTable.expiresAt, now),
        ))
        .limit(5);

      if (previousAttempts.length < 5) {
        await tx.insert(authTokensTable).values({
          userId: user.id,
          purpose: PASSWORD_RESET_ATTEMPT_PURPOSE,
          tokenHash: hashPasswordResetToken(createPasswordResetToken()),
          expiresAt: resetToken.expiresAt,
        });
        if (previousAttempts.length + 1 >= 5) {
          await tx.update(authTokensTable)
            .set({ purpose: "PASSWORD_RESET_FAILED" })
            .where(eq(authTokensTable.id, resetToken.id));
        }
      }

      return false;
    });

    if (!valid) {
      res.status(400).json({
        error: "InvalidResetCode",
        message: "Ce code est invalide, expiré ou a déjà été utilisé. Vérifiez le code ou demandez-en un nouveau.",
      });
      return;
    }

    res.json({ success: true, message: "Code vérifié. Vous pouvez choisir un nouveau mot de passe." });
  } catch (err) {
    req.log.error({ err }, "Password reset code verification failed");
    res.status(500).json({
      error: "InternalError",
      message: "La vérification du code a échoué. Réessayez plus tard.",
    });
  }
});

router.post("/password/link/resolve", passwordResetCompleteRateLimit, async (req, res) => {
  const parse = passwordResetLinkResolveSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({
      error: "InvalidResetLink",
      message: "Ce lien est invalide ou expiré. Demandez un nouveau code.",
    });
    return;
  }

  try {
    const linkTokenHash = hashPasswordResetToken(parse.data.linkToken);
    const email = await db.transaction(async (tx) => {
      const now = new Date();
      const [link] = await tx.select({ userId: authTokensTable.userId })
        .from(authTokensTable)
        .where(and(
          eq(authTokensTable.tokenHash, linkTokenHash),
          eq(authTokensTable.purpose, PASSWORD_RESET_LINK_PURPOSE),
          gt(authTokensTable.expiresAt, now),
        ))
        .limit(1)
        .for("update");
      if (!link) return null;

      const [user] = await tx.select({
        email: usersTable.email,
        status: usersTable.status,
      })
        .from(usersTable)
        .where(eq(usersTable.id, link.userId))
        .limit(1)
        .for("update");
      if (!user || user.status !== "ACTIVE") return null;

      const [activeCode] = await tx.select({ id: authTokensTable.id })
        .from(authTokensTable)
        .where(and(
          eq(authTokensTable.userId, link.userId),
          eq(authTokensTable.purpose, PASSWORD_RESET_PURPOSE),
          gt(authTokensTable.expiresAt, now),
        ))
        .limit(1);
      return activeCode ? user.email : null;
    });

    if (!email) {
      res.status(400).json({
        error: "InvalidResetLink",
        message: "Ce lien est invalide ou expiré. Demandez un nouveau code.",
      });
      return;
    }

    res.json({ email });
  } catch (err) {
    req.log.error({ err }, "Password reset link resolution failed");
    res.status(500).json({
      error: "InternalError",
      message: "Le lien de réinitialisation n’a pas pu être vérifié. Demandez un nouveau code.",
    });
  }
});

router.post("/password/reset", passwordResetCompleteRateLimit, async (req, res) => {
  const parse = passwordResetCompleteSchema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({
      error: "ValidationError",
      message: "Le code ou le lien est invalide, ou le nouveau mot de passe ne respecte pas les exigences.",
    });
    return;
  }

  try {
    const passwordHash = await bcrypt.hash(parse.data.newPassword, 10);
    const legacyToken = parse.data.token;
    const email = parse.data.email?.trim().toLowerCase();
    const code = parse.data.code;
    const changed = await db.transaction(async (tx) => {
      let userId: number;

      if (legacyToken) {
        const tokenHash = hashPasswordResetToken(legacyToken);
        const [candidateToken] = await tx.select({ userId: authTokensTable.userId })
          .from(authTokensTable)
          .where(and(
            eq(authTokensTable.tokenHash, tokenHash),
            eq(authTokensTable.purpose, PASSWORD_RESET_PURPOSE),
            gt(authTokensTable.expiresAt, new Date()),
          ))
          .limit(1);
        if (!candidateToken) return false;

        const [user] = await tx.select({ id: usersTable.id })
          .from(usersTable)
          .where(eq(usersTable.id, candidateToken.userId))
          .limit(1)
          .for("update");
        if (!user) return false;

        const [resetToken] = await tx.select({ id: authTokensTable.id })
          .from(authTokensTable)
          .where(and(
            eq(authTokensTable.tokenHash, tokenHash),
            eq(authTokensTable.purpose, PASSWORD_RESET_PURPOSE),
            gt(authTokensTable.expiresAt, new Date()),
          ))
          .limit(1)
          .for("update");
        if (!resetToken) return false;
        userId = user.id;
      } else {
        if (!email || !code) return false;
        const [user] = await tx.select({
          id: usersTable.id,
          status: usersTable.status,
        })
          .from(usersTable)
          .where(eq(usersTable.email, email))
          .limit(1)
          .for("update");
        if (!user || user.status !== "ACTIVE") return false;

        const now = new Date();
        const [resetToken] = await tx.select()
          .from(authTokensTable)
          .where(and(
            eq(authTokensTable.userId, user.id),
            eq(authTokensTable.purpose, PASSWORD_RESET_PURPOSE),
            gt(authTokensTable.expiresAt, now),
          ))
          .orderBy(desc(authTokensTable.createdAt))
          .limit(1)
          .for("update");
        if (!resetToken) return false;

        if (!verifyPasswordResetCode(code, user.id, resetToken.tokenHash)) {
          const previousAttempts = await tx.select({ id: authTokensTable.id })
            .from(authTokensTable)
            .where(and(
              eq(authTokensTable.userId, user.id),
              eq(authTokensTable.purpose, PASSWORD_RESET_ATTEMPT_PURPOSE),
              gte(authTokensTable.createdAt, resetToken.createdAt),
              gt(authTokensTable.expiresAt, now),
            ))
            .limit(5);

          if (previousAttempts.length < 5) {
            await tx.insert(authTokensTable).values({
              userId: user.id,
              purpose: PASSWORD_RESET_ATTEMPT_PURPOSE,
              tokenHash: hashPasswordResetToken(createPasswordResetToken()),
              expiresAt: resetToken.expiresAt,
            });
            if (previousAttempts.length + 1 >= 5) {
              await tx.update(authTokensTable)
                .set({ purpose: "PASSWORD_RESET_FAILED" })
                .where(eq(authTokensTable.id, resetToken.id));
            }
          }
          return false;
        }

        userId = user.id;
      }

      await tx.update(usersTable)
        .set({ passwordHash })
        .where(eq(usersTable.id, userId));
      await tx.delete(authSessionsTable).where(eq(authSessionsTable.userId, userId));
      await tx.update(authTokensTable)
        .set({ purpose: "PASSWORD_RESET_USED" })
        .where(and(
          eq(authTokensTable.userId, userId),
          inArray(authTokensTable.purpose, [PASSWORD_RESET_PURPOSE, "PASSWORD_RESET_OLD"]),
        ));
      await tx.update(authTokensTable)
        .set({ purpose: PASSWORD_RESET_LINK_USED_PURPOSE })
        .where(and(
          eq(authTokensTable.userId, userId),
          inArray(authTokensTable.purpose, [PASSWORD_RESET_LINK_PURPOSE, PASSWORD_RESET_LINK_OLD_PURPOSE]),
        ));
      return true;
    });

    if (!changed) {
      const isLegacyLink = Boolean(legacyToken);
      res.status(400).json({
        error: isLegacyLink ? "InvalidResetToken" : "InvalidResetCode",
        message: isLegacyLink
          ? "Ce lien est invalide ou expiré. Demandez un nouveau lien."
          : "Ce code est invalide, expiré ou a déjà été utilisé. Vérifiez le code ou demandez-en un nouveau.",
      });
      return;
    }

    clearAuthCookies(req, res);
    res.json({ success: true, message: "Mot de passe modifié. Vous pouvez vous connecter." });
  } catch (err) {
    req.log.error({ err }, "Password reset completion failed");
    res.status(500).json({
      error: "InternalError",
      message: "La réinitialisation a échoué. Demandez un nouveau code.",
    });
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
    const enrollmentSaved = await db.transaction(async (tx) => {
      await tx.update(adminMfaTable).set({
        enabledAt: new Date(),
        recoveryCodes: JSON.stringify(recovery.hashes),
        updatedAt: new Date(),
      }).where(and(eq(adminMfaTable.userId, user.id), isNull(adminMfaTable.enabledAt)));

      const [updatedMfa] = await tx.select({ enabledAt: adminMfaTable.enabledAt })
        .from(adminMfaTable)
        .where(eq(adminMfaTable.userId, user.id))
        .limit(1);
      if (!updatedMfa?.enabledAt) return false;

      await tx.delete(authSessionsTable).where(eq(authSessionsTable.userId, user.id));
      return true;
    });
    if (!enrollmentSaved) {
      res.status(409).json({ error: "Conflict", message: "La 2FA n’a pas pu être activée." });
      return;
    }

    const sessionId = await createAuthSessionRecord(user.id);
    setAuthSessionCookie(req, res, signToken(user.id, user.passwordHash, sessionId));
    req.log.warn({ userId: user.id }, "Administrator enabled MFA");
    res.json({ user: publicUser(user), recoveryCodes: recovery.codes });
  } catch (err) {
    req.log.warn({ err }, "Admin MFA enrollment rejected");
    res.status(401).json({ error: "Unauthorized", message: "Session d’activation 2FA invalide ou expirée." });
  }
});

router.post("/session/migrate", authRateLimit, (_req, res) => {
  clearAuthCookies(_req, res);
  res.status(401).json({
    error: "ReauthenticationRequired",
    message: "Reconnectez-vous pour activer la session sécurisée.",
  });
});

router.post("/logout", async (_req, res) => {
  try {
    await revokeAuthSessionFromToken(getRequestSessionToken(_req));
  } catch (err) {
    _req.log?.error({ err }, "Server-side session revocation failed");
    res.status(503).json({
      error: "SessionRevocationUnavailable",
      message: "La révocation de session n’a pas pu être confirmée. Réessayez lorsque le service sera disponible.",
    });
    return;
  }
  clearAuthCookies(_req, res);
  res.json({ success: true });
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
      accountNumber: user.accountNumber,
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

const accountSecurityCodeHistoryWindowMs = 60 * 60 * 1000;
const accountSecurityCodeCooldownMs = 60 * 1000;
const accountSecurityCodeMaxRequestsPerHour = 5;

async function requestAccountSecurityCode(
  req: AuthRequest,
  res: import("express").Response,
  action: AccountSecurityAction,
  password: string,
) {
  if (!isAccountSecurityEmailConfigured()) {
    res.status(503).json({
      error: "EmailNotConfigured",
      message: "L’envoi des codes de sécurité n’est pas configuré. Contactez le service client.",
    });
    return;
  }

  const userId = req.userId!;
  const code = createAccountSecurityCode();
  const tokenHash = hashAccountSecurityCode(code, userId, action);
  const purposes = ACCOUNT_SECURITY_PURPOSES[action];
  const recentRequestPurposes = [purposes.active, purposes.old, purposes.used, purposes.failed];
  const now = new Date();
  const issuance = await db.transaction(async (tx) => {
    const [user] = await tx.select({
      email: usersTable.email,
      passwordHash: usersTable.passwordHash,
      status: usersTable.status,
    })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .limit(1)
      .for("update");
    if (!user) return { kind: "missing" as const };
    if (user.status !== "ACTIVE") return { kind: "inactive" as const };
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      return { kind: "invalid-password" as const };
    }

    const recent = await tx.select({ createdAt: authTokensTable.createdAt })
      .from(authTokensTable)
      .where(and(
        eq(authTokensTable.userId, userId),
        inArray(authTokensTable.purpose, recentRequestPurposes),
        gte(authTokensTable.createdAt, new Date(now.getTime() - accountSecurityCodeHistoryWindowMs)),
      ))
      .orderBy(desc(authTokensTable.createdAt))
      .limit(accountSecurityCodeMaxRequestsPerHour)
      .for("update");
    if (
      recent.length >= accountSecurityCodeMaxRequestsPerHour ||
      (recent[0] && now.getTime() - recent[0].createdAt.getTime() < accountSecurityCodeCooldownMs)
    ) {
      return { kind: "rate-limited" as const };
    }

    await tx.update(authTokensTable)
      .set({ purpose: purposes.old })
      .where(and(
        eq(authTokensTable.userId, userId),
        eq(authTokensTable.purpose, purposes.active),
      ));
    await tx.insert(authTokensTable).values({
      userId,
      purpose: purposes.active,
      tokenHash,
      expiresAt: new Date(now.getTime() + ACCOUNT_SECURITY_CODE_TTL_MS),
    });
    return { kind: "issued" as const, email: user.email };
  });

  if (issuance.kind === "missing") {
    res.status(404).json({ error: "NotFound", message: "Utilisateur introuvable" });
    return;
  }
  if (issuance.kind === "inactive") {
    res.status(403).json({ error: "AccountUnavailable", message: "Ce compte ne peut pas effectuer cette action." });
    return;
  }
  if (issuance.kind === "invalid-password") {
    res.status(401).json({ error: "Unauthorized", message: "Mot de passe actuel incorrect" });
    return;
  }
  if (issuance.kind === "rate-limited") {
    res.status(429).json({ error: "TooManyRequests", message: "Attendez une minute avant de demander un nouveau code." });
    return;
  }

  try {
    await sendAccountSecurityCodeEmail(issuance.email, code, action);
  } catch (error) {
    const mailError = error as { code?: string; status?: number };
    req.log.error({ code: mailError.code, status: mailError.status }, "Account security email delivery failed");
    await db.update(authTokensTable)
      .set({ purpose: purposes.failed, expiresAt: new Date() })
      .where(eq(authTokensTable.tokenHash, tokenHash));
    res.status(503).json({
      error: "EmailDeliveryFailed",
      message: "Le code n’a pas pu être envoyé. Réessayez plus tard.",
    });
    return;
  }

  res.status(202).json({
    success: true,
    message: "Code de sécurité envoyé.",
    expiresInSeconds: ACCOUNT_SECURITY_CODE_TTL_MS / 1000,
  });
}

router.post("/password/change-code", accountSecurityRequestRateLimit, authMiddleware, async (req: AuthRequest, res) => {
  const parse = z.object({ currentPassword: z.string().min(1).max(256) }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Saisissez votre mot de passe actuel." });
    return;
  }

  try {
    await requestAccountSecurityCode(req, res, "changePassword", parse.data.currentPassword);
  } catch (err) {
    req.log.error({ err }, "Password change code request failed");
    if (!res.headersSent) {
      res.status(500).json({ error: "InternalError", message: "Impossible d’envoyer le code de sécurité." });
    }
  }
});

router.put("/password", authRateLimit, authMiddleware, async (req: AuthRequest, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string()
      .min(6, "Le nouveau mot de passe doit comporter au moins 6 caractères")
      .max(72, "Le mot de passe ne peut pas dépasser 72 caractères")
      .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
        message: "Le mot de passe ne peut pas dépasser 72 octets.",
      }),
    verificationCode: z.string().regex(/^\d{6}$/, "Saisissez le code à 6 chiffres reçu par email."),
  });

  const parse = schema.safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: parse.error.issues[0]?.message ?? "Données invalides" });
    return;
  }

  const { currentPassword, newPassword, verificationCode } = parse.data;

  try {
    const newHash = await bcrypt.hash(newPassword, 10);
    const result = await db.transaction(async (tx) => {
      const [user] = await tx.select({
        id: usersTable.id,
        passwordHash: usersTable.passwordHash,
        status: usersTable.status,
      })
        .from(usersTable)
        .where(eq(usersTable.id, req.userId!))
        .limit(1)
        .for("update");
      if (!user) return "missing" as const;
      if (user.status !== "ACTIVE") return "inactive" as const;
      if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
        return "invalid-password" as const;
      }

      const now = new Date();
      const purposes = ACCOUNT_SECURITY_PURPOSES.changePassword;
      const [challenge] = await tx.select()
        .from(authTokensTable)
        .where(and(
          eq(authTokensTable.userId, user.id),
          eq(authTokensTable.purpose, purposes.active),
          gt(authTokensTable.expiresAt, now),
        ))
        .orderBy(desc(authTokensTable.createdAt))
        .limit(1)
        .for("update");
      if (!challenge) return "invalid-code" as const;

      if (!verifyAccountSecurityCode(verificationCode, user.id, "changePassword", challenge.tokenHash)) {
        const attempts = await tx.select({ id: authTokensTable.id })
          .from(authTokensTable)
          .where(and(
            eq(authTokensTable.userId, user.id),
            eq(authTokensTable.purpose, purposes.attempt),
            gte(authTokensTable.createdAt, challenge.createdAt),
            gt(authTokensTable.expiresAt, now),
          ))
          .limit(5)
          .for("update");
        if (attempts.length < 5) {
          await tx.insert(authTokensTable).values({
            userId: user.id,
            purpose: purposes.attempt,
            tokenHash: hashPasswordResetToken(createPasswordResetToken()),
            expiresAt: challenge.expiresAt,
          });
          if (attempts.length + 1 >= 5) {
            await tx.update(authTokensTable)
              .set({ purpose: purposes.failed })
              .where(eq(authTokensTable.id, challenge.id));
          }
        }
        return "invalid-code" as const;
      }

      await tx.update(usersTable)
        .set({ passwordHash: newHash, updatedAt: now })
        .where(eq(usersTable.id, user.id));
      await tx.delete(authSessionsTable).where(eq(authSessionsTable.userId, user.id));
      await tx.update(authTokensTable)
        .set({ purpose: purposes.used })
        .where(eq(authTokensTable.id, challenge.id));
      return "changed" as const;
    });

    if (result === "missing") {
      res.status(404).json({ error: "NotFound", message: "Utilisateur introuvable" });
      return;
    }
    if (result === "inactive") {
      res.status(403).json({ error: "AccountUnavailable", message: "Ce compte ne peut pas effectuer cette action." });
      return;
    }
    if (result === "invalid-password") {
      res.status(401).json({ error: "Unauthorized", message: "Mot de passe actuel incorrect" });
      return;
    }
    if (result === "invalid-code") {
      res.status(400).json({
        error: "InvalidSecurityCode",
        message: "Le code est invalide, expiré ou déjà utilisé. Demandez un nouveau code.",
      });
      return;
    }

    clearAuthCookies(req, res);
    req.log.info({ userId: req.userId }, "Password changed after email verification");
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

router.get("/webhook-secret", authMiddleware, async (req: AuthRequest, res) => {
  try {
    const [user] = await db
      .select({ webhookSecretVersion: usersTable.webhookSecretVersion })
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "NotFound", message: "Compte introuvable." });
      return;
    }

    const version = Number(user.webhookSecretVersion ?? 0);
    res.json({ configured: version > 0, version });
  } catch (err) {
    req.log.error({ err }, "Webhook secret status error");
    res.status(500).json({ error: "InternalError", message: "Impossible de lire l’état du secret webhook." });
  }
});

router.post("/webhook-secret/rotate", authMiddleware, async (req: AuthRequest, res) => {
  if (!getWebhookSigningSecret()) {
    res.status(503).json({
      error: "WebhookSigningUnavailable",
      message: "La signature webhook n’est pas configurée sur le serveur.",
    });
    return;
  }

  try {
    await db.update(usersTable)
      .set({ webhookSecretVersion: sql`${usersTable.webhookSecretVersion} + 1`, updatedAt: new Date() })
      .where(eq(usersTable.id, req.userId!));

    const [user] = await db
      .select({ webhookSecretVersion: usersTable.webhookSecretVersion })
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);
    if (!user) {
      res.status(404).json({ error: "NotFound", message: "Compte introuvable." });
      return;
    }

    const version = Number(user.webhookSecretVersion);
    const secret = getWebhookSigningSecretForMerchant(req.userId!, version);
    if (!secret) {
      res.status(503).json({
        error: "WebhookSigningUnavailable",
        message: "Impossible de générer le secret webhook.",
      });
      return;
    }
    res.json({
      success: true,
      version,
      secret,
      message: "Conservez ce secret maintenant. L’ancien secret ne valide plus les nouvelles notifications.",
    });
  } catch (err) {
    req.log.error({ err, userId: req.userId }, "Webhook secret rotation error");
    res.status(500).json({ error: "InternalError", message: "Impossible de renouveler le secret webhook." });
  }
});

router.post("/account/delete-code", accountSecurityRequestRateLimit, authMiddleware, async (req: AuthRequest, res) => {
  const parse = z.object({ password: z.string().min(1).max(256) }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Saisissez votre mot de passe pour confirmer." });
    return;
  }

  try {
    await requestAccountSecurityCode(req, res, "deleteAccount", parse.data.password);
  } catch (err) {
    req.log.error({ err }, "Account deletion code request failed");
    if (!res.headersSent) {
      res.status(500).json({ error: "InternalError", message: "Impossible d’envoyer le code de sécurité." });
    }
  }
});

// DELETE /auth/account — permanently delete after email-code verification
router.delete("/account", authRateLimit, authMiddleware, async (req: AuthRequest, res) => {
  const parse = z.object({
    verificationCode: z.string().regex(/^\d{6}$/, "Saisissez le code à 6 chiffres reçu par email."),
  }).safeParse(req.body);
  if (!parse.success) {
    res.status(400).json({ error: "ValidationError", message: "Saisissez le code à 6 chiffres reçu par email." });
    return;
  }

  try {
    const r2References: string[] = [];
    const result = await db.transaction(async (tx) => {
      const [user] = await tx.select({
        id: usersTable.id,
        status: usersTable.status,
      })
        .from(usersTable)
        .where(eq(usersTable.id, req.userId!))
        .limit(1)
        .for("update");
      if (!user) return "missing" as const;
      if (user.status !== "ACTIVE") return "inactive" as const;

      const now = new Date();
      const purposes = ACCOUNT_SECURITY_PURPOSES.deleteAccount;
      const [challenge] = await tx.select()
        .from(authTokensTable)
        .where(and(
          eq(authTokensTable.userId, user.id),
          eq(authTokensTable.purpose, purposes.active),
          gt(authTokensTable.expiresAt, now),
        ))
        .orderBy(desc(authTokensTable.createdAt))
        .limit(1)
        .for("update");
      if (!challenge) return "invalid-code" as const;

      if (!verifyAccountSecurityCode(parse.data.verificationCode, user.id, "deleteAccount", challenge.tokenHash)) {
        const attempts = await tx.select({ id: authTokensTable.id })
          .from(authTokensTable)
          .where(and(
            eq(authTokensTable.userId, user.id),
            eq(authTokensTable.purpose, purposes.attempt),
            gte(authTokensTable.createdAt, challenge.createdAt),
            gt(authTokensTable.expiresAt, now),
          ))
          .limit(5)
          .for("update");
        if (attempts.length < 5) {
          await tx.insert(authTokensTable).values({
            userId: user.id,
            purpose: purposes.attempt,
            tokenHash: hashPasswordResetToken(createPasswordResetToken()),
            expiresAt: challenge.expiresAt,
          });
          if (attempts.length + 1 >= 5) {
            await tx.update(authTokensTable)
              .set({ purpose: purposes.failed })
              .where(eq(authTokensTable.id, challenge.id));
          }
        }
        return "invalid-code" as const;
      }

      await tx.update(authTokensTable)
        .set({ purpose: purposes.used })
        .where(eq(authTokensTable.id, challenge.id));

      const documents = await tx.select({ fileData: kycDocumentsTable.fileData })
        .from(kycDocumentsTable)
        .where(eq(kycDocumentsTable.userId, user.id));
      for (const document of documents) {
        if (fromKycR2StorageReference(document.fileData)) {
          r2References.push(document.fileData!);
        }
      }
      const profiles = await tx.select({ signatureData: kycProfilesTable.signatureData })
        .from(kycProfilesTable)
        .where(eq(kycProfilesTable.userId, user.id));
      for (const profile of profiles) {
        if (fromKycR2StorageReference(profile.signatureData)) {
          r2References.push(profile.signatureData!);
        }
      }

      await tx.delete(usersTable).where(eq(usersTable.id, user.id));
      return "deleted" as const;
    });

    if (result === "missing") {
      res.status(404).json({ error: "NotFound", message: "Utilisateur introuvable" });
      return;
    }
    if (result === "inactive") {
      res.status(403).json({ error: "AccountUnavailable", message: "Ce compte ne peut pas effectuer cette action." });
      return;
    }
    if (result === "invalid-code") {
      res.status(400).json({
        error: "InvalidSecurityCode",
        message: "Le code est invalide, expiré ou déjà utilisé. Demandez un nouveau code.",
      });
      return;
    }

    const cleanupResults = await Promise.allSettled(r2References.map(deleteKycR2Reference));
    const failedReferences = cleanupResults.flatMap((cleanup, index) =>
      cleanup.status === "rejected" ? [r2References[index]] : [],
    );
    if (failedReferences.length > 0) {
      req.log.error(
        { failedCount: failedReferences.length, objectReferences: failedReferences },
        "Account was deleted but some KYC objects remain in R2",
      );
      clearAuthCookies(req, res);
      res.status(500).json({
        error: "StorageCleanupIncomplete",
        message: "Le compte a été supprimé, mais certaines pièces restent à effacer du stockage externe.",
      });
      return;
    }

    clearAuthCookies(req, res);
    req.log.info({ userId: req.userId }, "Account deleted after email verification");
    res.json({ success: true, message: "Compte supprimé avec succès" });
  } catch (err) {
    req.log.error({ err }, "Account deletion error");
    res.status(500).json({ error: "InternalError", message: "Échec de la suppression du compte" });
  }
});

export default router;
