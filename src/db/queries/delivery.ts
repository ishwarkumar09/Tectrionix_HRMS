import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  initiativeEpics,
  initiativeProjects,
  issues,
  milestoneIssues,
  projectDecisions,
  projectInitiatives,
  projectMilestones,
  projectReleases,
  projectRisks,
  releaseChecklistItems,
  releaseIssues,
  testCases,
  testExecutions,
  testRuns,
  testSuites,
  user,
  workflowStatuses,
} from "@/db/schema";

const ownerUser = alias(user, "delivery_owner");

export async function listProjectReleases(projectId: string) {
  return db
    .select({
      id: projectReleases.id,
      name: projectReleases.name,
      version: projectReleases.version,
      description: projectReleases.description,
      ownerId: projectReleases.ownerId,
      ownerName: ownerUser.name,
      startDate: projectReleases.startDate,
      releaseDate: projectReleases.releaseDate,
      status: projectReleases.status,
      notes: projectReleases.notes,
      deploymentStatus: projectReleases.deploymentStatus,
    })
    .from(projectReleases)
    .leftJoin(ownerUser, eq(projectReleases.ownerId, ownerUser.id))
    .where(eq(projectReleases.projectId, projectId))
    .orderBy(desc(projectReleases.createdAt));
}

export async function getReleaseById(id: string) {
  const [row] = await db.select().from(projectReleases).where(eq(projectReleases.id, id)).limit(1);
  return row ?? null;
}

export async function listReleaseIssues(releaseId: string) {
  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      statusCategory: workflowStatuses.category,
      statusName: workflowStatuses.name,
    })
    .from(releaseIssues)
    .innerJoin(issues, eq(releaseIssues.issueId, issues.id))
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(eq(releaseIssues.releaseId, releaseId))
    .orderBy(asc(issues.issueKey));
}

export async function listReleaseChecklist(releaseId: string) {
  return db
    .select()
    .from(releaseChecklistItems)
    .where(eq(releaseChecklistItems.releaseId, releaseId))
    .orderBy(asc(releaseChecklistItems.label));
}

export async function listProjectMilestones(projectId: string) {
  return db
    .select({
      id: projectMilestones.id,
      name: projectMilestones.name,
      description: projectMilestones.description,
      ownerId: projectMilestones.ownerId,
      ownerName: ownerUser.name,
      dueDate: projectMilestones.dueDate,
      completionCriteria: projectMilestones.completionCriteria,
      status: projectMilestones.status,
      risk: projectMilestones.risk,
      sprintId: projectMilestones.sprintId,
      releaseId: projectMilestones.releaseId,
    })
    .from(projectMilestones)
    .leftJoin(ownerUser, eq(projectMilestones.ownerId, ownerUser.id))
    .where(eq(projectMilestones.projectId, projectId))
    .orderBy(asc(projectMilestones.dueDate), asc(projectMilestones.name));
}

export async function getMilestoneById(id: string) {
  const [row] = await db.select().from(projectMilestones).where(eq(projectMilestones.id, id)).limit(1);
  return row ?? null;
}

export async function listProjectMilestoneIssues(projectId: string) {
  return db
    .select({
      milestoneId: milestoneIssues.milestoneId,
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      statusCategory: workflowStatuses.category,
    })
    .from(milestoneIssues)
    .innerJoin(projectMilestones, eq(milestoneIssues.milestoneId, projectMilestones.id))
    .innerJoin(issues, eq(milestoneIssues.issueId, issues.id))
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(eq(projectMilestones.projectId, projectId));
}

export async function listMilestoneIssues(milestoneId: string) {
  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      statusCategory: workflowStatuses.category,
    })
    .from(milestoneIssues)
    .innerJoin(issues, eq(milestoneIssues.issueId, issues.id))
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(eq(milestoneIssues.milestoneId, milestoneId))
    .orderBy(asc(issues.issueKey));
}

export async function listProjectRisks(projectId: string) {
  return db
    .select({
      id: projectRisks.id,
      title: projectRisks.title,
      description: projectRisks.description,
      category: projectRisks.category,
      probability: projectRisks.probability,
      impact: projectRisks.impact,
      ownerId: projectRisks.ownerId,
      ownerName: ownerUser.name,
      mitigationPlan: projectRisks.mitigationPlan,
      dueDate: projectRisks.dueDate,
      status: projectRisks.status,
      linkedIssueId: projectRisks.linkedIssueId,
    })
    .from(projectRisks)
    .leftJoin(ownerUser, eq(projectRisks.ownerId, ownerUser.id))
    .where(eq(projectRisks.projectId, projectId))
    .orderBy(desc(projectRisks.updatedAt));
}

export async function listProjectDecisions(projectId: string) {
  return db
    .select({
      id: projectDecisions.id,
      title: projectDecisions.title,
      context: projectDecisions.context,
      optionsConsidered: projectDecisions.optionsConsidered,
      selectedDecision: projectDecisions.selectedDecision,
      ownerId: projectDecisions.ownerId,
      ownerName: ownerUser.name,
      decisionDate: projectDecisions.decisionDate,
      relatedIssueId: projectDecisions.relatedIssueId,
    })
    .from(projectDecisions)
    .leftJoin(ownerUser, eq(projectDecisions.ownerId, ownerUser.id))
    .where(eq(projectDecisions.projectId, projectId))
    .orderBy(desc(projectDecisions.createdAt));
}

export async function listTestSuites(projectId: string) {
  return db.select().from(testSuites).where(eq(testSuites.projectId, projectId)).orderBy(asc(testSuites.name));
}

export async function listTestCases(projectId: string) {
  return db
    .select({
      id: testCases.id,
      caseKey: testCases.caseKey,
      title: testCases.title,
      description: testCases.description,
      preconditions: testCases.preconditions,
      steps: testCases.steps,
      expectedResults: testCases.expectedResults,
      priority: testCases.priority,
      ownerName: ownerUser.name,
      suiteId: testCases.suiteId,
      linkedIssueId: testCases.linkedIssueId,
      environment: testCases.environment,
    })
    .from(testCases)
    .leftJoin(ownerUser, eq(testCases.ownerId, ownerUser.id))
    .where(eq(testCases.projectId, projectId))
    .orderBy(asc(testCases.caseKey));
}

export async function listTestCaseKeys(projectId: string) {
  const rows = await db
    .select({ caseKey: testCases.caseKey })
    .from(testCases)
    .where(eq(testCases.projectId, projectId));
  return rows.map((row) => row.caseKey);
}

export async function listTestRuns(projectId: string) {
  return db
    .select()
    .from(testRuns)
    .where(eq(testRuns.projectId, projectId))
    .orderBy(desc(testRuns.createdAt));
}

export async function getTestRunById(id: string) {
  const [row] = await db.select().from(testRuns).where(eq(testRuns.id, id)).limit(1);
  return row ?? null;
}

export async function getTestCaseById(id: string) {
  const [row] = await db.select().from(testCases).where(eq(testCases.id, id)).limit(1);
  return row ?? null;
}

export async function getTestExecutionById(id: string) {
  const [row] = await db.select().from(testExecutions).where(eq(testExecutions.id, id)).limit(1);
  return row ?? null;
}

export async function listTestExecutions(runId: string) {
  return db
    .select({
      id: testExecutions.id,
      caseId: testExecutions.caseId,
      caseKey: testCases.caseKey,
      title: testCases.title,
      status: testExecutions.status,
      actualResults: testExecutions.actualResults,
      bugIssueId: testExecutions.bugIssueId,
      executedAt: testExecutions.executedAt,
    })
    .from(testExecutions)
    .innerJoin(testCases, eq(testExecutions.caseId, testCases.id))
    .where(eq(testExecutions.runId, runId))
    .orderBy(asc(testCases.caseKey));
}

export async function listAccessibleInitiatives(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }
  const linked = await db
    .select({ initiativeId: initiativeProjects.initiativeId })
    .from(initiativeProjects)
    .where(inArray(initiativeProjects.projectId, projectIds));
  const ids = [...new Set(linked.map((row) => row.initiativeId))];
  if (ids.length === 0) {
    return [];
  }
  return db
    .select()
    .from(projectInitiatives)
    .where(inArray(projectInitiatives.id, ids))
    .orderBy(asc(projectInitiatives.name));
}

export async function listInitiativeProjects(initiativeIds: string[]) {
  if (initiativeIds.length === 0) {
    return [];
  }
  return db
    .select()
    .from(initiativeProjects)
    .where(inArray(initiativeProjects.initiativeId, initiativeIds));
}

export async function listInitiativeEpics(initiativeIds: string[]) {
  if (initiativeIds.length === 0) {
    return [];
  }
  return db
    .select({
      initiativeId: initiativeEpics.initiativeId,
      issueId: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      projectId: issues.projectId,
      startDate: issues.startDate,
      dueDate: issues.dueDate,
    })
    .from(initiativeEpics)
    .innerJoin(issues, eq(initiativeEpics.issueId, issues.id))
    .where(inArray(initiativeEpics.initiativeId, initiativeIds));
}

export async function listRoadmapReleases(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }
  return db
    .select({
      id: projectReleases.id,
      projectId: projectReleases.projectId,
      name: projectReleases.name,
      version: projectReleases.version,
      releaseDate: projectReleases.releaseDate,
      status: projectReleases.status,
    })
    .from(projectReleases)
    .where(inArray(projectReleases.projectId, projectIds))
    .orderBy(asc(projectReleases.releaseDate));
}

export async function listRoadmapMilestones(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }
  return db
    .select({
      id: projectMilestones.id,
      projectId: projectMilestones.projectId,
      name: projectMilestones.name,
      dueDate: projectMilestones.dueDate,
      status: projectMilestones.status,
      risk: projectMilestones.risk,
    })
    .from(projectMilestones)
    .where(inArray(projectMilestones.projectId, projectIds))
    .orderBy(asc(projectMilestones.dueDate));
}

export async function searchDeliveryRecords(projectIds: string[], pattern: string) {
  if (projectIds.length === 0) {
    return { releases: [], milestones: [], risks: [], testCases: [] };
  }
  const [releases, milestones, risks, cases] = await Promise.all([
    db
      .select({
        id: projectReleases.id,
        projectId: projectReleases.projectId,
        name: projectReleases.name,
        version: projectReleases.version,
      })
      .from(projectReleases)
      .where(
        and(
          inArray(projectReleases.projectId, projectIds),
          or(sql`${projectReleases.name} ilike ${pattern}`, sql`${projectReleases.version} ilike ${pattern}`),
        ),
      )
      .limit(6),
    db
      .select({
        id: projectMilestones.id,
        projectId: projectMilestones.projectId,
        name: projectMilestones.name,
      })
      .from(projectMilestones)
      .where(and(inArray(projectMilestones.projectId, projectIds), sql`${projectMilestones.name} ilike ${pattern}`))
      .limit(6),
    db
      .select({
        id: projectRisks.id,
        projectId: projectRisks.projectId,
        title: projectRisks.title,
      })
      .from(projectRisks)
      .where(and(inArray(projectRisks.projectId, projectIds), sql`${projectRisks.title} ilike ${pattern}`))
      .limit(6),
    db
      .select({
        id: testCases.id,
        projectId: testCases.projectId,
        caseKey: testCases.caseKey,
        title: testCases.title,
      })
      .from(testCases)
      .where(
        and(
          inArray(testCases.projectId, projectIds),
          or(sql`${testCases.caseKey} ilike ${pattern}`, sql`${testCases.title} ilike ${pattern}`),
        ),
      )
      .limit(6),
  ]);
  return { releases, milestones, risks, testCases: cases };
}

export async function countFailedExecutionsForRelease(releaseId: string) {
  const [row] = await db
    .select({
      failed: sql<number>`coalesce(sum(case when ${testExecutions.status} = 'FAIL' then 1 else 0 end), 0)::int`,
    })
    .from(testRuns)
    .innerJoin(testExecutions, eq(testExecutions.runId, testRuns.id))
    .where(eq(testRuns.releaseId, releaseId));
  return row?.failed ?? 0;
}
