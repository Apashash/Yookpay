import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { db } from "@workspace/db";
import { platformConfigTable, usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getJwtSecret, isSessionBoundToPassword } from "../middlewares/authMiddleware";
import { getRequestSessionToken } from "./authCookies";

const MAINTENANCE_CONFIG_KEY = "maintenance_mode";

export const MAINTENANCE_MESSAGE =
  "YookPay est temporairement en maintenance. Réessayez plus tard.";

export async function isMaintenanceEnabled(): Promise<boolean> {
  const [setting] = await db
    .select({ value: platformConfigTable.value })
    .from(platformConfigTable)
    .where(eq(platformConfigTable.key, MAINTENANCE_CONFIG_KEY))
    .limit(1);
  return setting?.value === "true";
}

export function isMaintenanceExemptPath(path: string): boolean {
  return path === "/healthz" ||
    path === "/maintenance/status" ||
    path === "/support-links" ||
    path === "/auth/login" ||
    path === "/auth/register" ||
    path === "/auth/admin-mfa/enable" ||
    path === "/telegram/webhook" ||
    path.startsWith("/ipn/") ||
    path === "/izipay/webhook";
}

export function isMaintenanceBlockedCheckoutPath(path: string): boolean {
  return path === "/payment-links/public" || path.startsWith("/payment-links/public/");
}

export function isMaintenanceAdminUser(
  user: { role?: string; status?: string } | null | undefined,
): boolean {
  return user?.role === "ADMIN" && user.status === "ACTIVE";
}

/**
 * During maintenance, allow only admins and routes needed to authenticate,
 * display the maintenance notice, check health, or settle provider callbacks.
 */
export async function maintenanceMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (req.method === "OPTIONS" || isMaintenanceExemptPath(req.path)) {
      next();
      return;
    }

    if (!(await isMaintenanceEnabled())) {
      next();
      return;
    }

    if (isMaintenanceBlockedCheckoutPath(req.path)) {
      res.status(503).json({
        error: "MaintenanceMode",
        maintenance: true,
        message: MAINTENANCE_MESSAGE,
      });
      return;
    }

    const token = getRequestSessionToken(req);
    const secret = getJwtSecret();
    if (token && secret) {
      try {
        const payload = jwt.verify(token, secret, { algorithms: ["HS256"] }) as { userId?: number; session?: string };
        if (Number.isInteger(payload.userId)) {
          const [user] = await db
            .select({
              role: usersTable.role,
              status: usersTable.status,
              passwordHash: usersTable.passwordHash,
            })
            .from(usersTable)
            .where(eq(usersTable.id, payload.userId!))
            .limit(1);
          if (
            isMaintenanceAdminUser(user) &&
            isSessionBoundToPassword(payload.session, user.passwordHash, secret)
          ) {
            next();
            return;
          }
        }
      } catch {
        // Invalid, expired, or unrecognized tokens do not bypass maintenance.
      }
    }

    res.status(503).json({
      error: "MaintenanceMode",
      maintenance: true,
      message: MAINTENANCE_MESSAGE,
    });
  } catch (error) {
    req.log?.error({ error }, "Maintenance access check failed");
    res.status(503).json({
      error: "MaintenanceMode",
      maintenance: true,
      message: MAINTENANCE_MESSAGE,
    });
  }
}
