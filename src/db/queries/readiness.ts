import { lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, employees, issues, session } from "@/db/schema";

export async function pingDatabase() {
  await db.execute(sql`select 1`);
}

export async function runIntegrityChecks() {
  const [
    employeeCount,
    orphanIssues,
    crossProjectParents,
    selfLinks,
    duplicateActiveSprints,
    expiredSessions,
    auditCount,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(employees),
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

  const crossProjectParentCount = executeRowCount(crossProjectParents);
  const selfLinkCount = executeRowCount(selfLinks);
  const duplicateActiveSprintCount = executeRowCount(duplicateActiveSprints);

  return [
    {
      key: "employees",
      label: "Member records",
      ok: true,
      detail: `${Number(employeeCount[0]?.count ?? 0)} members stored`,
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
  ];
}
