import { db } from "@/db";
import { auditLogs } from "@/db/schema";

type AuditInput = {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeData?: unknown;
  afterData?: unknown;
};

export async function writeAuditLog(input: AuditInput) {
  await db.insert(auditLogs).values({
    actorId: input.actorId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    beforeData: input.beforeData ?? null,
    afterData: input.afterData ?? null,
  });
}
