import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  appErrorEvents,
  auditLogs,
  employees,
  issues,
  leaveBalanceTransactions,
  session,
  user,
} from "@/db/schema";

export async function pingDatabase() {
  await db.execute(sql`select 1`);
}

export async function listAuditLogs(input: {
  q?: string;
  page: number;
  pageSize?: number;
}) {
  const pageSize = input.pageSize ?? 25;
  const offset = (Math.max(1, input.page) - 1) * pageSize;
  const pattern = input.q?.trim() ? `%${input.q.trim()}%` : null;
  const where = pattern
    ? sql`(${auditLogs.action} ilike ${pattern} or ${auditLogs.entityType} ilike ${pattern} or coalesce(${auditLogs.entityId}, '') ilike ${pattern})`
    : undefined;
  const [rows, countRows] = await Promise.all([
    db
      .select({
        id: auditLogs.id,
        actorId: auditLogs.actorId,
        actorName: user.name,
        action: auditLogs.action,
        entityType: auditLogs.entityType,
        entityId: auditLogs.entityId,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(user, eq(auditLogs.actorId, user.id))
      .where(where)
      .orderBy(desc(auditLogs.createdAt))
      .limit(pageSize)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(auditLogs)
      .where(where),
  ]);
  const total = Number(countRows[0]?.count ?? 0);
  return {
    rows,
    total,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listUserSessions(userId: string) {
  return db
    .select({
      id: session.id,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      ipAddress: session.ipAddress,
      userAgent: session.userAgent,
    })
    .from(session)
    .where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
    .orderBy(desc(session.createdAt));
}

export async function listActiveSessions() {
  return db
    .select({
      id: session.id,
      userId: session.userId,
      userName: user.name,
      userEmail: user.email,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      ipAddress: session.ipAddress,
      userAgent: session.userAgent,
    })
    .from(session)
    .innerJoin(user, eq(session.userId, user.id))
    .where(gt(session.expiresAt, new Date()))
    .orderBy(desc(session.createdAt))
    .limit(100);
}

export async function listRecentErrorEvents(limit = 20) {
  return db
    .select()
    .from(appErrorEvents)
    .orderBy(desc(appErrorEvents.createdAt))
    .limit(limit);
}

export async function runIntegrityChecks() {
  const [
    employeeCount,
    openSessionDupes,
    orphanLeaveLedger,
    orphanIssues,
    crossProjectParents,
    selfLinks,
    duplicateActiveSprints,
    expiredSessions,
    auditCount,
    errorCount,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(employees),
    db.execute(sql`
      select employee_id, count(*) as open_count
      from attendance_sessions
      where check_out_at is null
      group by employee_id
      having count(*) > 1
    `),
    db
      .select({ count: sql<number>`count(*)` })
      .from(leaveBalanceTransactions)
      .leftJoin(employees, eq(leaveBalanceTransactions.employeeId, employees.id))
      .where(sql`${employees.id} is null`),
    db
      .select({ count: sql<number>`count(*)` })
      .from(issues)
      .where(sql`${issues.parentId} is not null and not exists (
        select 1 from issues parent where parent.id = ${issues.parentId}
      )`),
    db.execute(sql`
      select child.id
      from issues child
      inner join issues parent on parent.id = child.parent_id
      where child.project_id <> parent.project_id
    `),
    db.execute(sql`
      select id from issue_links where source_issue_id = target_issue_id
    `),
    db.execute(sql`
      select project_id, count(*) as active_count
      from sprints
      where status = 'ACTIVE'
      group by project_id
      having count(*) > 1
    `),
    db
      .select({ count: sql<number>`count(*)` })
      .from(session)
      .where(lt(session.expiresAt, new Date())),
    db.select({ count: sql<number>`count(*)` }).from(auditLogs),
    db.select({ count: sql<number>`count(*)` }).from(appErrorEvents),
  ]);

  function executeRowCount(result: unknown) {
    if (Array.isArray(result)) {
      return result.length;
    }
    if (result && typeof result === "object" && Array.isArray((result as { rows?: unknown[] }).rows)) {
      return (result as { rows: unknown[] }).rows.length;
    }
    return Number((result as { length?: number }).length ?? 0);
  }

  const duplicateOpenSessions = executeRowCount(openSessionDupes);
  const crossProjectParentCount = executeRowCount(crossProjectParents);
  const selfLinkCount = executeRowCount(selfLinks);
  const duplicateActiveSprintCount = executeRowCount(duplicateActiveSprints);

  return [
    {
      key: "employees",
      label: "Employee records",
      ok: true,
      detail: `${Number(employeeCount[0]?.count ?? 0)} employees stored`,
    },
    {
      key: "open-sessions",
      label: "Open attendance sessions",
      ok: duplicateOpenSessions === 0,
      detail:
        duplicateOpenSessions === 0
          ? "At most one open attendance session per employee"
          : `${duplicateOpenSessions} employees have more than one open session`,
    },
    {
      key: "leave-ledger",
      label: "Leave ledger references",
      ok: Number(orphanLeaveLedger[0]?.count ?? 0) === 0,
      detail:
        Number(orphanLeaveLedger[0]?.count ?? 0) === 0
          ? "Every ledger row points at an employee"
          : `${Number(orphanLeaveLedger[0]?.count ?? 0)} ledger rows are missing an employee`,
    },
    {
      key: "issue-parents",
      label: "Issue parent links",
      ok: Number(orphanIssues[0]?.count ?? 0) === 0,
      detail:
        Number(orphanIssues[0]?.count ?? 0) === 0
          ? "Every child issue points at an existing parent"
          : `${Number(orphanIssues[0]?.count ?? 0)} issues reference a missing parent`,
    },
    {
      key: "cross-project-parents",
      label: "Cross-project parent links",
      ok: crossProjectParentCount === 0,
      detail:
        crossProjectParentCount === 0
          ? "Every parent issue belongs to the same project as its child"
          : `${crossProjectParentCount} issues have a parent in another project`,
    },
    {
      key: "self-links",
      label: "Self issue links",
      ok: selfLinkCount === 0,
      detail:
        selfLinkCount === 0
          ? "No issue is linked to itself"
          : `${selfLinkCount} issue links point at the same issue`,
    },
    {
      key: "active-sprints",
      label: "Active sprint uniqueness",
      ok: duplicateActiveSprintCount === 0,
      detail:
        duplicateActiveSprintCount === 0
          ? "Each project has at most one active sprint"
          : `${duplicateActiveSprintCount} projects have more than one active sprint`,
    },
    {
      key: "expired-sessions",
      label: "Expired auth sessions",
      ok: true,
      detail: `${Number(expiredSessions[0]?.count ?? 0)} expired sessions waiting for cleanup`,
    },
    {
      key: "audit-logs",
      label: "Audit log volume",
      ok: true,
      detail: `${Number(auditCount[0]?.count ?? 0)} audit rows stored`,
    },
    {
      key: "error-events",
      label: "Recorded application errors",
      ok: true,
      detail: `${Number(errorCount[0]?.count ?? 0)} sanitized error events stored`,
    },
  ];
}

export async function recordAppError(input: {
  digest?: string | null;
  message: string;
  path?: string | null;
}) {
  await db.insert(appErrorEvents).values({
    digest: input.digest ?? null,
    message: input.message,
    path: input.path ?? null,
  });
}
