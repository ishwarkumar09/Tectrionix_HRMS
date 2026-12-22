import { lt } from "drizzle-orm";
import { db } from "@/db";
import { appErrorEvents, auditLogs, session } from "@/db/schema";
import { getOrganizationSettings } from "@/db/queries/organization";

export async function runRetentionJobs() {
  const settings = await getOrganizationSettings();
  const auditDays = settings?.auditRetentionDays ?? 2555;
  const cutoff = new Date(Date.now() - auditDays * 86_400_000);
  const expiredSessions = await db
    .delete(session)
    .where(lt(session.expiresAt, new Date()))
    .returning({ id: session.id });
  const expiredAudit = await db
    .delete(auditLogs)
    .where(lt(auditLogs.createdAt, cutoff))
    .returning({ id: auditLogs.id });
  const errorCutoff = new Date(Date.now() - 90 * 86_400_000);
  const expiredErrors = await db
    .delete(appErrorEvents)
    .where(lt(appErrorEvents.createdAt, errorCutoff))
    .returning({ id: appErrorEvents.id });
  return {
    expiredSessions: expiredSessions.length,
    expiredAudit: expiredAudit.length,
    expiredErrors: expiredErrors.length,
    auditRetentionDays: auditDays,
    documentRetentionDays: settings?.documentRetentionDays ?? 2555,
  };
}
