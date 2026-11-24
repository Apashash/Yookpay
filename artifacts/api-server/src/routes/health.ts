import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { isMaintenanceEnabled, MAINTENANCE_MESSAGE } from "../lib/maintenance";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/maintenance/status", async (_req, res) => {
  try {
    const enabled = await isMaintenanceEnabled();
    res.setHeader("Cache-Control", "no-store");
    res.json({ enabled, message: enabled ? MAINTENANCE_MESSAGE : null });
  } catch {
    res.status(503).json({
      error: "ServiceUnavailable",
      message: "Impossible de vérifier l’état de maintenance.",
    });
  }
});

export default router;
