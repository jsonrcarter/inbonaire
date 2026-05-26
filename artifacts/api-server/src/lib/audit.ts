import type { Request } from "express";
import { db } from "../db";
import { securityAuditLogs } from "@workspace/db";
import { logger } from "../logger";

export async function logSuperadminBusinessEdit(
  req: Request,
  businessId: number,
  businessName: string,
  action: string,
  details: Record<string, unknown>,
): Promise<void> {
  try {
    await db.insert(securityAuditLogs).values({
      userId: (req as any).user?.id ?? null,
      action,
      ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
      userAgent: req.headers["user-agent"] ?? null,
      details: {
        businessId,
        businessName,
        adminUsername: (req as any).user?.username ?? null,
        ...details,
      },
      targetResourceType: "business",
      targetResourceId: businessId,
      timestamp: new Date(),
    } as any);
  } catch (err) {
    logger.error("[audit] Failed to write superadmin business-edit log", { err, businessId, action });
  }
}
