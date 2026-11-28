import { Response, NextFunction } from "express";
import { db } from "@workspace/db";
import { adminMfaTable, usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import type { AuthRequest } from "./authMiddleware";
import { getTotpEncryptionKey, isAdminMfaSetupRequired } from "../lib/adminTotp";

export async function adminMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.userId) {
    res.status(401).json({ error: "Unauthorized", message: "Authentication required" });
    return;
  }

  const allowedIps = (process.env.ADMIN_ALLOWED_IPS ?? "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  if (allowedIps.length > 0) {
    const requestIp = (req.ip ?? "").replace(/^::ffff:/, "");
    const normalizedAllowedIps = new Set(allowedIps.map((ip) => ip.replace(/^::ffff:/, "")));
    if (!normalizedAllowedIps.has(requestIp)) {
      res.status(403).json({ error: "Forbidden", message: "Accès administrateur non autorisé depuis cette adresse réseau." });
      return;
    }
  }

  try {
    const [user] = await db
      .select({ role: usersTable.role })
      .from(usersTable)
      .where(eq(usersTable.id, req.userId))
      .limit(1);

    if (!user || user.role !== "ADMIN") {
      res.status(403).json({ error: "Forbidden", message: "Accès réservé aux administrateurs" });
      return;
    }
    const [mfa] = await db
      .select({ enabledAt: adminMfaTable.enabledAt })
      .from(adminMfaTable)
      .where(eq(adminMfaTable.userId, req.userId))
      .limit(1);
    if (isAdminMfaSetupRequired(Boolean(mfa?.enabledAt), Boolean(getTotpEncryptionKey()))) {
      res.status(403).json({
        error: "AdminMfaRequired",
        message: "Configurez la validation en deux étapes avant d’utiliser le panneau administrateur.",
      });
      return;
    }
    next();
  } catch {
    res.status(500).json({ error: "InternalError", message: "Failed to verify admin access" });
  }
}
