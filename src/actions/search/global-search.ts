"use server";

import { and, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { issues, projectMembers, projects, sprints } from "@/db/schema";
import { isProjectAdmin } from "@/lib/project-access";
import { getCurrentUser } from "@/lib/session";

export type GlobalSearchHit = {
  id: string;
  type: string;
  label: string;
  href: string;
};

export async function globalSearchAction(query: string): Promise<GlobalSearchHit[]> {
  const user = await getCurrentUser();
  const term = query.trim();
  if (!user || term.length < 2) {
    return [];
  }

  const pattern = `%${term}%`;
  const admin = isProjectAdmin(user);
  const memberships = admin
    ? []
    : await db
        .select({ projectId: projectMembers.projectId })
        .from(projectMembers)
        .where(eq(projectMembers.userId, user.id));
  const projectIds = memberships.map((row) => row.projectId);
  if (!admin && projectIds.length === 0) {
    return [];
  }

  const projectFilter = admin
    ? isNull(projects.archivedAt)
    : and(isNull(projects.archivedAt), inArray(projects.id, projectIds));

  const [projectRows, issueRows, sprintRows] = await Promise.all([
    db
      .select({ id: projects.id, key: projects.key, name: projects.name })
      .from(projects)
      .where(and(projectFilter, or(ilike(projects.name, pattern), ilike(projects.key, pattern))))
      .limit(8),
    db
      .select({
        id: issues.id,
        projectId: issues.projectId,
        issueKey: issues.issueKey,
        title: issues.title,
      })
      .from(issues)
      .innerJoin(projects, eq(issues.projectId, projects.id))
      .where(and(projectFilter, or(ilike(issues.title, pattern), ilike(issues.issueKey, pattern))))
      .limit(8),
    db
      .select({
        id: sprints.id,
        projectId: sprints.projectId,
        name: sprints.name,
        projectKey: projects.key,
      })
      .from(sprints)
      .innerJoin(projects, eq(sprints.projectId, projects.id))
      .where(and(projectFilter, ilike(sprints.name, pattern)))
      .limit(8),
  ]);

  return [
    ...projectRows.map((row) => ({
      id: row.id,
      type: "Project",
      label: `${row.key} · ${row.name}`,
      href: `/projects/${row.id}`,
    })),
    ...issueRows.map((row) => ({
      id: row.id,
      type: "Issue",
      label: `${row.issueKey} · ${row.title}`,
      href: `/projects/${row.projectId}?issue=${row.id}`,
    })),
    ...sprintRows.map((row) => ({
      id: row.id,
      type: "Sprint",
      label: `${row.projectKey} · ${row.name}`,
      href: `/projects/${row.projectId}/backlog`,
    })),
  ];
}
