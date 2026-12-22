import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  issueCollaborators,
  issueComponents,
  issueLabels,
  issueLinks,
  issueWatchers,
  issues,
  projectComponents,
  projectFavorites,
  projectLabels,
  projectMemberHistory,
  projectMembers,
  projectRecentViews,
  projectTemplates,
  projects,
  timeEntries,
  user,
  workflowStatuses,
  workflowTransitions,
  workItemTypes,
} from "@/db/schema";
import type { PortfolioScope, ProjectRole } from "@/lib/project-constants";
import { isProjectAdmin } from "@/lib/project-access";

type AccessUser = {
  id: string;
  roles: readonly string[];
  permissions: readonly string[];
};

export async function listWorkItemTypes() {
  return db
    .select()
    .from(workItemTypes)
    .where(eq(workItemTypes.isActive, true))
    .orderBy(asc(workItemTypes.name));
}

export async function listProjectTemplates() {
  return db
    .select()
    .from(projectTemplates)
    .where(eq(projectTemplates.isActive, true))
    .orderBy(asc(projectTemplates.name));
}

export async function getProjectTemplateById(id: string) {
  const [row] = await db
    .select()
    .from(projectTemplates)
    .where(eq(projectTemplates.id, id))
    .limit(1);
  return row ?? null;
}

export async function listPortfolioProjects(input: {
  user: AccessUser;
  scope: PortfolioScope;
  q?: string;
}) {
  const includeAll = isProjectAdmin(input.user);
  const memberships = await db
    .select({
      projectId: projectMembers.projectId,
      role: projectMembers.role,
    })
    .from(projectMembers)
    .where(eq(projectMembers.userId, input.user.id));
  const membershipByProject = new Map(
    memberships.map((row) => [row.projectId, row.role as ProjectRole]),
  );
  const memberProjectIds = memberships.map((row) => row.projectId);

  const conditions = [];
  if (input.scope === "archived") {
    conditions.push(isNotNull(projects.archivedAt));
  } else {
    conditions.push(isNull(projects.archivedAt));
  }
  if (input.scope === "completed") {
    conditions.push(eq(projects.status, "COMPLETED"));
  }
  if (input.scope === "on_hold") {
    conditions.push(eq(projects.status, "ON_HOLD"));
  }
  if (input.scope === "draft") {
    conditions.push(eq(projects.status, "DRAFT"));
  }
  if (input.q) {
    conditions.push(
      or(ilike(projects.name, `%${input.q}%`), ilike(projects.key, `%${input.q}%`))!,
    );
  }

  if (!includeAll) {
    if (memberProjectIds.length === 0) {
      return [];
    }
    conditions.push(inArray(projects.id, memberProjectIds));
  }

  if (input.scope === "managed") {
    conditions.push(
      or(eq(projects.leadId, input.user.id), eq(projects.managerId, input.user.id))!,
    );
  }
  if (input.scope === "contributing" || input.scope === "mine") {
    if (memberProjectIds.length === 0) {
      return [];
    }
    conditions.push(inArray(projects.id, memberProjectIds));
  }

  let favoriteIds: string[] = [];
  if (input.scope === "favorites") {
    const favorites = await db
      .select({ projectId: projectFavorites.projectId })
      .from(projectFavorites)
      .where(eq(projectFavorites.userId, input.user.id));
    favoriteIds = favorites.map((row) => row.projectId);
    if (favoriteIds.length === 0) {
      return [];
    }
    conditions.push(inArray(projects.id, favoriteIds));
  }

  let recentIds: string[] = [];
  if (input.scope === "recent") {
    const recent = await db
      .select({ projectId: projectRecentViews.projectId })
      .from(projectRecentViews)
      .where(eq(projectRecentViews.userId, input.user.id))
      .orderBy(desc(projectRecentViews.viewedAt))
      .limit(20);
    recentIds = recent.map((row) => row.projectId);
    if (recentIds.length === 0) {
      return [];
    }
    conditions.push(inArray(projects.id, recentIds));
  }

  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      key: projects.key,
      description: projects.description,
      leadId: projects.leadId,
      status: projects.status,
      projectType: projects.projectType,
      methodology: projects.methodology,
      priority: projects.priority,
      startDate: projects.startDate,
      targetEndDate: projects.targetEndDate,
      archivedAt: projects.archivedAt,
      leadName: user.name,
    })
    .from(projects)
    .leftJoin(user, eq(projects.leadId, user.id))
    .where(and(...conditions))
    .orderBy(asc(projects.name));

  const favoriteSet = new Set(
    (
      await db
        .select({ projectId: projectFavorites.projectId })
        .from(projectFavorites)
        .where(eq(projectFavorites.userId, input.user.id))
    ).map((row) => row.projectId),
  );

  const mapped = rows.map((row) => ({
    ...row,
    membershipRole: membershipByProject.get(row.id) ?? null,
    favorite: favoriteSet.has(row.id),
  }));

  if (input.scope === "recent") {
    const order = new Map(recentIds.map((id, index) => [id, index]));
    return mapped.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }
  return mapped;
}

export async function recordProjectView(projectId: string, userId: string) {
  await db
    .insert(projectRecentViews)
    .values({ projectId, userId, viewedAt: new Date() })
    .onConflictDoUpdate({
      target: [projectRecentViews.projectId, projectRecentViews.userId],
      set: { viewedAt: new Date() },
    });
}

export async function isProjectFavorite(projectId: string, userId: string) {
  const [row] = await db
    .select()
    .from(projectFavorites)
    .where(
      and(eq(projectFavorites.projectId, projectId), eq(projectFavorites.userId, userId)),
    )
    .limit(1);
  return Boolean(row);
}

export async function listProjectMemberHistory(projectId: string) {
  return db
    .select({
      id: projectMemberHistory.id,
      userId: projectMemberHistory.userId,
      role: projectMemberHistory.role,
      action: projectMemberHistory.action,
      createdAt: projectMemberHistory.createdAt,
      userName: user.name,
    })
    .from(projectMemberHistory)
    .innerJoin(user, eq(projectMemberHistory.userId, user.id))
    .where(eq(projectMemberHistory.projectId, projectId))
    .orderBy(desc(projectMemberHistory.createdAt))
    .limit(50);
}

export async function listProjectLabels(projectId: string) {
  return db
    .select()
    .from(projectLabels)
    .where(eq(projectLabels.projectId, projectId))
    .orderBy(asc(projectLabels.name));
}

export async function listIssueLabels(issueId: string) {
  return db
    .select({
      id: projectLabels.id,
      name: projectLabels.name,
    })
    .from(issueLabels)
    .innerJoin(projectLabels, eq(issueLabels.labelId, projectLabels.id))
    .where(eq(issueLabels.issueId, issueId))
    .orderBy(asc(projectLabels.name));
}

export async function listProjectComponents(projectId: string) {
  return db
    .select()
    .from(projectComponents)
    .where(eq(projectComponents.projectId, projectId))
    .orderBy(asc(projectComponents.name));
}

export async function listIssueComponents(issueId: string) {
  return db
    .select({
      id: projectComponents.id,
      name: projectComponents.name,
    })
    .from(issueComponents)
    .innerJoin(projectComponents, eq(issueComponents.componentId, projectComponents.id))
    .where(eq(issueComponents.issueId, issueId))
    .orderBy(asc(projectComponents.name));
}

export async function listIssueLinks(issueId: string) {
  const outgoing = await db
    .select({
      id: issueLinks.id,
      linkType: issueLinks.linkType,
      dependencyKind: issueLinks.dependencyKind,
      issueId: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      direction: sql<string>`'out'`,
    })
    .from(issueLinks)
    .innerJoin(issues, eq(issueLinks.targetIssueId, issues.id))
    .where(eq(issueLinks.sourceIssueId, issueId));
  const incoming = await db
    .select({
      id: issueLinks.id,
      linkType: issueLinks.linkType,
      dependencyKind: issueLinks.dependencyKind,
      issueId: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      direction: sql<string>`'in'`,
    })
    .from(issueLinks)
    .innerJoin(issues, eq(issueLinks.sourceIssueId, issues.id))
    .where(eq(issueLinks.targetIssueId, issueId));
  return [...outgoing, ...incoming];
}

export async function listBlockingLinks(projectId: string) {
  return db
    .select({
      sourceIssueId: issueLinks.sourceIssueId,
      targetIssueId: issueLinks.targetIssueId,
    })
    .from(issueLinks)
    .where(
      and(
        eq(issueLinks.projectId, projectId),
        inArray(issueLinks.linkType, ["BLOCKS", "DEPENDS_ON", "REQUIRED_BY", "IS_BLOCKED_BY"]),
      ),
    );
}

export async function listSchedulingLinksForIssues(issueIds: string[]) {
  if (issueIds.length === 0) {
    return [];
  }
  return db
    .select({
      sourceIssueId: issueLinks.sourceIssueId,
      targetIssueId: issueLinks.targetIssueId,
      linkType: issueLinks.linkType,
    })
    .from(issueLinks)
    .where(
      and(
        inArray(issueLinks.linkType, ["BLOCKS", "DEPENDS_ON", "REQUIRED_BY", "IS_BLOCKED_BY"]),
        or(inArray(issueLinks.sourceIssueId, issueIds), inArray(issueLinks.targetIssueId, issueIds)),
      ),
    );
}

export async function getIssueByKey(issueKey: string) {
  const [row] = await db.select().from(issues).where(eq(issues.issueKey, issueKey)).limit(1);
  return row ?? null;
}

export async function listIssueWatchers(issueId: string) {
  return db
    .select({
      userId: issueWatchers.userId,
      name: user.name,
    })
    .from(issueWatchers)
    .innerJoin(user, eq(issueWatchers.userId, user.id))
    .where(eq(issueWatchers.issueId, issueId))
    .orderBy(asc(user.name));
}

export async function isWatchingIssue(issueId: string, userId: string) {
  const [row] = await db
    .select()
    .from(issueWatchers)
    .where(and(eq(issueWatchers.issueId, issueId), eq(issueWatchers.userId, userId)))
    .limit(1);
  return Boolean(row);
}

export async function listIssueCollaborators(issueId: string) {
  return db
    .select({
      userId: issueCollaborators.userId,
      name: user.name,
    })
    .from(issueCollaborators)
    .innerJoin(user, eq(issueCollaborators.userId, user.id))
    .where(eq(issueCollaborators.issueId, issueId))
    .orderBy(asc(user.name));
}

export async function listWorkflowTransitions(projectId: string) {
  return db
    .select()
    .from(workflowTransitions)
    .where(eq(workflowTransitions.projectId, projectId));
}

export async function getProjectOverviewMetrics(projectId: string, today: string) {
  const issueRows = await db
    .select({
      id: issues.id,
      statusCategory: workflowStatuses.category,
      isBlocked: issues.isBlocked,
      dueDate: issues.dueDate,
      sprintId: issues.sprintId,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(eq(issues.projectId, projectId));

  const totalWork = issueRows.length;
  const completedWork = issueRows.filter((row) => row.statusCategory === "DONE").length;
  const inProgressWork = issueRows.filter((row) => row.statusCategory === "IN_PROGRESS").length;
  const openWork = totalWork - completedWork;
  const blockedWork = issueRows.filter((row) => row.isBlocked).length;
  const overdueWork = issueRows.filter(
    (row) =>
      row.statusCategory !== "DONE" && row.dueDate !== null && row.dueDate < today,
  ).length;

  const [timeRow] = await db
    .select({
      minutes: sql<number>`coalesce(sum(${timeEntries.durationMinutes}), 0)::int`,
    })
    .from(timeEntries)
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .where(and(eq(issues.projectId, projectId), eq(timeEntries.status, "COMPLETED")));

  return {
    totalWork,
    completedWork,
    openWork,
    inProgressWork,
    blockedWork,
    overdueWork,
    loggedMinutes: timeRow?.minutes ?? 0,
    issueRows,
  };
}
