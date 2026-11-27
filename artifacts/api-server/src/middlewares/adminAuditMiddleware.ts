import type { NextFunction, Request, Response } from "express";
import { db } from "@workspace/db";
import { adminAuditLogsTable } from "@workspace/db/schema";
import type { AuthRequest } from "./authMiddleware";

const AUDITED_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function adminAuditMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!AUDITED_METHODS.has(req.method.toUpperCase()) || !req.userId) {
    next();
    return;
  }

  res.once("finish", () => {
    const path = req.originalUrl.split("?", 1)[0].slice(0, 500);
    void db.insert(adminAuditLogsTable).values({
      adminUserId: req.userId!,
      method: req.method.toUpperCase().slice(0, 10),
      path,
      statusCode: res.statusCode,
      requestId: String(req.id ?? "").slice(0, 100) || null,
    }).catch((err) => {
      req.log?.error({ err, adminUserId: req.userId, method: req.method, path }, "Admin audit log write failed");
    });
  });

  next();
}
