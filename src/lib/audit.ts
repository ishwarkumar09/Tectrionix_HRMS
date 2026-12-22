import { headers } from "next/headers";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";

type AuditInput = {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeData?: unknown;
  afterData?: unknown;
  ipAddress?: string | null;
};

async function requestIpAddress() {
  try {
    const store = await headers();
    return (
      store.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      store.get("x-real-ip") ||
      null
    );
  } catch {
    return null;
  }
}

export async function writeAuditLog(input: AuditInput) {
  await db.insert(auditLogs).values({
    actorId: input.actorId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    beforeData: input.beforeData ?? null,
    afterData: input.afterData ?? null,
    ipAddress: input.ipAddress ?? (await requestIpAddress()),
  });
}
