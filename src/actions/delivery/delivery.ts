"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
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
  projects,
  releaseChecklistItems,
  releaseIssues,
  testCases,
  testExecutions,
  testRuns,
  testSuites,
} from "@/db/schema";
import {
  countFailedExecutionsForRelease,
  getMilestoneById,
  getReleaseById,
  getTestCaseById,
  getTestExecutionById,
  getTestRunById,
  listReleaseChecklist,
  listReleaseIssues,
  listTestCaseKeys,
  listTestCases,
} from "@/db/queries/delivery";
import {
  getIssueById,
  getProjectById,
  getProjectMembership,
  listWorkflowStatuses,
  writeActivityLog,
} from "@/db/queries/projects";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { canConvertFailedTest, generateReleaseNotes, nextTestCaseKey } from "@/lib/delivery";
import { formatIssueKey, nextIssueRank } from "@/lib/project-constants";
import { requireAuth } from "@/lib/permissions";
import { canCreateIssue, canManageProject, canViewProject } from "@/lib/project-access";
import {
  decisionWriteSchema,
  initiativeEpicSchema,
  initiativeWriteSchema,
  milestoneIssueSchema,
  milestoneWriteSchema,
  releaseChecklistSchema,
  releaseIssueSchema,
  releaseWriteSchema,
  riskWriteSchema,
  testCaseWriteSchema,
  testExecutionWriteSchema,
  testRunWriteSchema,
  testSuiteWriteSchema,
} from "@/lib/validators/projects";
import { withProjectIssueLock } from "@/services/issues/hierarchy";

function field(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function revalidateDelivery(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/releases`);
  revalidatePath(`/projects/${projectId}/delivery`);
  revalidatePath(`/projects/${projectId}/qa`);
  revalidatePath(`/projects/${projectId}/capacity`);
  revalidatePath(`/projects/${projectId}/views`);
  revalidatePath("/projects/roadmap");
}

async function requireProjectViewer(projectId: string) {
  const actor = await requireAuth();
  const membership = await getProjectMembership(projectId, actor.id);
  if (!canViewProject(actor, membership?.role ?? null)) {
    throw new Error("Project access required.");
  }
  return { actor, membership };
}

async function requireProjectManager(projectId: string) {
  const access = await requireProjectViewer(projectId);
  if (!canManageProject(access.actor, access.membership?.role ?? null)) {
    throw new Error("Project manager permission required.");
  }
  return access;
}

async function requireContributor(projectId: string) {
  const access = await requireProjectViewer(projectId);
  if (!canCreateIssue(access.actor, access.membership?.role ?? null)) {
    throw new Error("Contributor permission required.");
  }
  return access;
}

async function assertIssueInProject(issueId: string | undefined, projectId: string) {
  if (!issueId) {
    return null;
  }
  const issue = await getIssueById(issueId);
  if (!issue || issue.projectId !== projectId) {
    throw new Error("Linked work must belong to this project.");
  }
  return issue;
}

export async function createReleaseAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = releaseWriteSchema.safeParse({
      projectId: field(formData, "projectId"),
      name: field(formData, "name"),
      version: field(formData, "version"),
      description: field(formData, "description"),
      ownerId: field(formData, "ownerId"),
      startDate: field(formData, "startDate"),
      releaseDate: field(formData, "releaseDate"),
      status: field(formData, "status") || "UNRELEASED",
      notes: field(formData, "notes"),
      deploymentStatus: field(formData, "deploymentStatus") || "NOT_STARTED",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid release.");
    }
    const { actor } = await requireProjectManager(parsed.data.projectId);
    const [created] = await db
      .insert(projectReleases)
      .values({
        projectId: parsed.data.projectId,
        name: parsed.data.name,
        version: parsed.data.version,
        description: parsed.data.description,
        ownerId: parsed.data.ownerId ?? actor.id,
        startDate: parsed.data.startDate,
        releaseDate: parsed.data.releaseDate,
        status: parsed.data.status,
        notes: parsed.data.notes,
        deploymentStatus: parsed.data.deploymentStatus,
      })
      .returning({ id: projectReleases.id });
    await db.insert(releaseChecklistItems).values([
      { releaseId: created.id, label: "Unresolved bugs reviewed" },
      { releaseId: created.id, label: "Release notes prepared" },
      { releaseId: created.id, label: "Test run completed" },
    ]);
    await writeAuditLog({
      actorId: actor.id,
      action: "release.created",
      entityType: "release",
      entityId: created.id,
      afterData: { projectId: parsed.data.projectId, version: parsed.data.version },
    });
    revalidateDelivery(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the release.");
  }
}

export async function updateReleaseAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const releaseId = field(formData, "releaseId");
    const release = await getReleaseById(releaseId);
    if (!release) {
      return fail("Release not found.");
    }
    const parsed = releaseWriteSchema.safeParse({
      projectId: release.projectId,
      name: field(formData, "name"),
      version: field(formData, "version"),
      description: field(formData, "description"),
      ownerId: field(formData, "ownerId"),
      startDate: field(formData, "startDate"),
      releaseDate: field(formData, "releaseDate"),
      status: field(formData, "status") || release.status,
      notes: field(formData, "notes"),
      deploymentStatus: field(formData, "deploymentStatus") || release.deploymentStatus,
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid release.");
    }
    const { actor } = await requireProjectManager(release.projectId);
    await db
      .update(projectReleases)
      .set({
        name: parsed.data.name,
        version: parsed.data.version,
        description: parsed.data.description,
        ownerId: parsed.data.ownerId ?? release.ownerId,
        startDate: parsed.data.startDate,
        releaseDate: parsed.data.releaseDate,
        status: parsed.data.status,
        notes: parsed.data.notes,
        deploymentStatus: parsed.data.deploymentStatus,
        updatedAt: new Date(),
      })
      .where(eq(projectReleases.id, release.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "release.updated",
      entityType: "release",
      entityId: release.id,
      afterData: { status: parsed.data.status },
    });
    revalidateDelivery(release.projectId);
    revalidatePath(`/projects/${release.projectId}/releases/${release.id}`);
    return ok({ id: release.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the release.");
  }
}

export async function attachReleaseIssueAction(formData: FormData): Promise<ActionResult<undefined>> {
  try {
    const parsed = releaseIssueSchema.safeParse({
      releaseId: field(formData, "releaseId"),
      issueId: field(formData, "issueId"),
    });
    if (!parsed.success) {
      return fail("Invalid release issue.");
    }
    const release = await getReleaseById(parsed.data.releaseId);
    if (!release) {
      return fail("Release not found.");
    }
    await requireProjectManager(release.projectId);
    await assertIssueInProject(parsed.data.issueId, release.projectId);
    await db.insert(releaseIssues).values(parsed.data).onConflictDoNothing();
    revalidateDelivery(release.projectId);
    revalidatePath(`/projects/${release.projectId}/releases/${release.id}`);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add the issue to the release.");
  }
}

export async function addReleaseChecklistAction(formData: FormData): Promise<ActionResult<undefined>> {
  try {
    const parsed = releaseChecklistSchema.safeParse({
      releaseId: field(formData, "releaseId"),
      label: field(formData, "label"),
    });
    if (!parsed.success) {
      return fail("Invalid checklist item.");
    }
    const release = await getReleaseById(parsed.data.releaseId);
    if (!release) {
      return fail("Release not found.");
    }
    await requireProjectManager(release.projectId);
    await db.insert(releaseChecklistItems).values(parsed.data);
    revalidatePath(`/projects/${release.projectId}/releases/${release.id}`);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add the checklist item.");
  }
}

export async function toggleReleaseChecklistAction(itemId: string): Promise<ActionResult<undefined>> {
  try {
    const [item] = await db
      .select()
      .from(releaseChecklistItems)
      .where(eq(releaseChecklistItems.id, itemId))
      .limit(1);
    if (!item) {
      return fail("Checklist item not found.");
    }
    const release = await getReleaseById(item.releaseId);
    if (!release) {
      return fail("Release not found.");
    }
    await requireProjectManager(release.projectId);
    await db
      .update(releaseChecklistItems)
      .set({ done: !item.done })
      .where(eq(releaseChecklistItems.id, item.id));
    revalidatePath(`/projects/${release.projectId}/releases/${release.id}`);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the checklist.");
  }
}

export async function generateReleaseNotesAction(releaseId: string): Promise<ActionResult<{ notes: string }>> {
  try {
    const release = await getReleaseById(releaseId);
    if (!release) {
      return fail("Release not found.");
    }
    await requireProjectManager(release.projectId);
    const linked = await listReleaseIssues(release.id);
    const notes = generateReleaseNotes({
      name: release.name,
      version: release.version,
      issues: linked,
    });
    await db
      .update(projectReleases)
      .set({ notes, updatedAt: new Date() })
      .where(eq(projectReleases.id, release.id));
    revalidatePath(`/projects/${release.projectId}/releases/${release.id}`);
    return ok({ notes });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to generate release notes.");
  }
}

export async function createMilestoneAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = milestoneWriteSchema.safeParse({
      projectId: field(formData, "projectId"),
      name: field(formData, "name"),
      description: field(formData, "description"),
      ownerId: field(formData, "ownerId"),
      dueDate: field(formData, "dueDate"),
      completionCriteria: field(formData, "completionCriteria"),
      status: field(formData, "status") || "PLANNED",
      risk: field(formData, "risk") || "MEDIUM",
      sprintId: field(formData, "sprintId"),
      releaseId: field(formData, "releaseId"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid milestone.");
    }
    const { actor } = await requireProjectManager(parsed.data.projectId);
    if (parsed.data.releaseId) {
      const release = await getReleaseById(parsed.data.releaseId);
      if (!release || release.projectId !== parsed.data.projectId) {
        return fail("Release must belong to this project.");
      }
    }
    const [created] = await db
      .insert(projectMilestones)
      .values({
        projectId: parsed.data.projectId,
        name: parsed.data.name,
        description: parsed.data.description,
        ownerId: parsed.data.ownerId ?? actor.id,
        dueDate: parsed.data.dueDate,
        completionCriteria: parsed.data.completionCriteria,
        status: parsed.data.status,
        risk: parsed.data.risk,
        sprintId: parsed.data.sprintId ?? null,
        releaseId: parsed.data.releaseId ?? null,
      })
      .returning({ id: projectMilestones.id });
    revalidateDelivery(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the milestone.");
  }
}

export async function attachMilestoneIssueAction(formData: FormData): Promise<ActionResult<undefined>> {
  try {
    const parsed = milestoneIssueSchema.safeParse({
      milestoneId: field(formData, "milestoneId"),
      issueId: field(formData, "issueId"),
    });
    if (!parsed.success) {
      return fail("Invalid milestone issue.");
    }
    const milestone = await getMilestoneById(parsed.data.milestoneId);
    if (!milestone) {
      return fail("Milestone not found.");
    }
    await requireProjectManager(milestone.projectId);
    await assertIssueInProject(parsed.data.issueId, milestone.projectId);
    await db.insert(milestoneIssues).values(parsed.data).onConflictDoNothing();
    revalidateDelivery(milestone.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to link the milestone issue.");
  }
}

export async function createRiskAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = riskWriteSchema.safeParse({
      projectId: field(formData, "projectId"),
      title: field(formData, "title"),
      description: field(formData, "description"),
      category: field(formData, "category") || "DELIVERY",
      probability: field(formData, "probability") || 3,
      impact: field(formData, "impact") || 3,
      ownerId: field(formData, "ownerId"),
      mitigationPlan: field(formData, "mitigationPlan"),
      dueDate: field(formData, "dueDate"),
      status: field(formData, "status") || "OPEN",
      linkedIssueId: field(formData, "linkedIssueId"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid risk.");
    }
    const { actor } = await requireProjectManager(parsed.data.projectId);
    await assertIssueInProject(parsed.data.linkedIssueId, parsed.data.projectId);
    const [created] = await db
      .insert(projectRisks)
      .values({
        projectId: parsed.data.projectId,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        probability: parsed.data.probability,
        impact: parsed.data.impact,
        ownerId: parsed.data.ownerId ?? actor.id,
        mitigationPlan: parsed.data.mitigationPlan,
        dueDate: parsed.data.dueDate,
        status: parsed.data.status,
        linkedIssueId: parsed.data.linkedIssueId ?? null,
      })
      .returning({ id: projectRisks.id });
    revalidateDelivery(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the risk.");
  }
}

export async function updateRiskStatusAction(formData: FormData): Promise<ActionResult<undefined>> {
  try {
    const riskId = field(formData, "riskId");
    const status = field(formData, "status");
    const [risk] = await db.select().from(projectRisks).where(eq(projectRisks.id, riskId)).limit(1);
    if (!risk) {
      return fail("Risk not found.");
    }
    await requireProjectManager(risk.projectId);
    const parsed = riskWriteSchema.shape.status.safeParse(status);
    if (!parsed.success) {
      return fail("Invalid risk status.");
    }
    await db
      .update(projectRisks)
      .set({ status: parsed.data, updatedAt: new Date() })
      .where(eq(projectRisks.id, risk.id));
    revalidateDelivery(risk.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the risk.");
  }
}

export async function createDecisionAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = decisionWriteSchema.safeParse({
      projectId: field(formData, "projectId"),
      title: field(formData, "title"),
      context: field(formData, "context"),
      optionsConsidered: field(formData, "optionsConsidered"),
      selectedDecision: field(formData, "selectedDecision"),
      ownerId: field(formData, "ownerId"),
      decisionDate: field(formData, "decisionDate"),
      relatedIssueId: field(formData, "relatedIssueId"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid decision.");
    }
    const { actor } = await requireProjectManager(parsed.data.projectId);
    await assertIssueInProject(parsed.data.relatedIssueId, parsed.data.projectId);
    const [created] = await db
      .insert(projectDecisions)
      .values({
        projectId: parsed.data.projectId,
        title: parsed.data.title,
        context: parsed.data.context,
        optionsConsidered: parsed.data.optionsConsidered,
        selectedDecision: parsed.data.selectedDecision,
        ownerId: parsed.data.ownerId ?? actor.id,
        decisionDate: parsed.data.decisionDate,
        relatedIssueId: parsed.data.relatedIssueId ?? null,
      })
      .returning({ id: projectDecisions.id });
    revalidateDelivery(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to record the decision.");
  }
}

export async function createTestSuiteAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = testSuiteWriteSchema.safeParse({
      projectId: field(formData, "projectId"),
      name: field(formData, "name"),
      description: field(formData, "description"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid test suite.");
    }
    await requireContributor(parsed.data.projectId);
    const [created] = await db.insert(testSuites).values(parsed.data).returning({ id: testSuites.id });
    revalidateDelivery(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the test suite.");
  }
}

export async function createTestCaseAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = testCaseWriteSchema.safeParse({
      projectId: field(formData, "projectId"),
      suiteId: field(formData, "suiteId"),
      title: field(formData, "title"),
      description: field(formData, "description"),
      preconditions: field(formData, "preconditions"),
      steps: field(formData, "steps"),
      expectedResults: field(formData, "expectedResults"),
      priority: field(formData, "priority") || "MEDIUM",
      ownerId: field(formData, "ownerId"),
      linkedIssueId: field(formData, "linkedIssueId"),
      environment: field(formData, "environment"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid test case.");
    }
    const { actor } = await requireContributor(parsed.data.projectId);
    await assertIssueInProject(parsed.data.linkedIssueId, parsed.data.projectId);
    const project = await getProjectById(parsed.data.projectId);
    if (!project) {
      return fail("Project not found.");
    }
    const caseKey = nextTestCaseKey(await listTestCaseKeys(project.id), project.key);
    const [created] = await db
      .insert(testCases)
      .values({
        projectId: parsed.data.projectId,
        suiteId: parsed.data.suiteId ?? null,
        caseKey,
        title: parsed.data.title,
        description: parsed.data.description,
        preconditions: parsed.data.preconditions,
        steps: parsed.data.steps,
        expectedResults: parsed.data.expectedResults,
        priority: parsed.data.priority,
        ownerId: parsed.data.ownerId ?? actor.id,
        linkedIssueId: parsed.data.linkedIssueId ?? null,
        environment: parsed.data.environment,
      })
      .returning({ id: testCases.id });
    revalidateDelivery(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the test case.");
  }
}

export async function createTestRunAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = testRunWriteSchema.safeParse({
      projectId: field(formData, "projectId"),
      releaseId: field(formData, "releaseId"),
      name: field(formData, "name"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid test run.");
    }
    const { actor } = await requireContributor(parsed.data.projectId);
    if (parsed.data.releaseId) {
      const release = await getReleaseById(parsed.data.releaseId);
      if (!release || release.projectId !== parsed.data.projectId) {
        return fail("Release must belong to this project.");
      }
    }
    const cases = await listTestCases(parsed.data.projectId);
    const created = await db.transaction(async (tx) => {
      const [run] = await tx
        .insert(testRuns)
        .values({
          projectId: parsed.data.projectId,
          releaseId: parsed.data.releaseId ?? null,
          name: parsed.data.name,
          createdBy: actor.id,
        })
        .returning({ id: testRuns.id });
      if (cases.length > 0) {
        await tx.insert(testExecutions).values(
          cases.map((testCase) => ({
            runId: run.id,
            caseId: testCase.id,
            status: "NOT_EXECUTED",
          })),
        );
      }
      return run;
    });
    revalidateDelivery(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the test run.");
  }
}

export async function updateTestExecutionAction(formData: FormData): Promise<ActionResult<undefined>> {
  try {
    const parsed = testExecutionWriteSchema.safeParse({
      executionId: field(formData, "executionId"),
      status: field(formData, "status"),
      actualResults: field(formData, "actualResults"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid test execution.");
    }
    const execution = await getTestExecutionById(parsed.data.executionId);
    if (!execution) {
      return fail("Test execution not found.");
    }
    const run = await getTestRunById(execution.runId);
    if (!run) {
      return fail("Test run not found.");
    }
    const { actor } = await requireContributor(run.projectId);
    await db
      .update(testExecutions)
      .set({
        status: parsed.data.status,
        actualResults: parsed.data.actualResults,
        executedBy: actor.id,
        executedAt: new Date(),
      })
      .where(eq(testExecutions.id, execution.id));
    revalidateDelivery(run.projectId);
    revalidatePath(`/projects/${run.projectId}/qa/runs/${run.id}`);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the test execution.");
  }
}

export async function createBugFromFailedTestAction(
  executionId: string,
): Promise<ActionResult<{ issueId: string }>> {
  try {
    const execution = await getTestExecutionById(executionId);
    if (!execution) {
      return fail("Test execution not found.");
    }
    if (execution.bugIssueId) {
      return ok({ issueId: execution.bugIssueId });
    }
    if (!canConvertFailedTest(execution.status, execution.bugIssueId)) {
      return fail("Only a failed test without an existing bug can create a bug.");
    }
    const run = await getTestRunById(execution.runId);
    const testCase = await getTestCaseById(execution.caseId);
    if (!run || !testCase) {
      return fail("Test run or case not found.");
    }
    const { actor } = await requireContributor(run.projectId);
    const statuses = await listWorkflowStatuses(run.projectId);
    const status = statuses[0];
    if (!status) {
      return fail("This project has no workflow status.");
    }
    const created = await withProjectIssueLock(run.projectId, async (tx) => {
      const [current] = await tx
        .select()
        .from(testExecutions)
        .where(eq(testExecutions.id, execution.id))
        .limit(1);
      if (current?.bugIssueId) {
        return { id: current.bugIssueId };
      }
      const [updated] = await tx
        .update(projects)
        .set({
          issueCounter: sql`${projects.issueCounter} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(projects.id, run.projectId))
        .returning({ issueCounter: projects.issueCounter, key: projects.key });
      const issueKey = formatIssueKey(updated.key, updated.issueCounter);
      const [issue] = await tx
        .insert(issues)
        .values({
          projectId: run.projectId,
          issueKey,
          title: `Failed test ${testCase.caseKey}: ${testCase.title}`,
          description: execution.actualResults,
          type: "BUG",
          statusId: status.id,
          reporterId: actor.id,
          reproductionSteps: testCase.steps,
          expectedBehavior: testCase.expectedResults,
          actualBehavior: execution.actualResults,
          environment: testCase.environment,
          rankOrder: nextIssueRank(),
        })
        .returning({ id: issues.id });
      await tx
        .update(testExecutions)
        .set({ bugIssueId: issue.id })
        .where(and(eq(testExecutions.id, execution.id), sql`${testExecutions.bugIssueId} is null`));
      return issue;
    });
    await writeActivityLog({
      issueId: created.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: created.id,
      action: "issue.created",
      meta: { source: "failed_test", executionId },
    });
    revalidateDelivery(run.projectId);
    revalidatePath(`/projects/${run.projectId}/qa/runs/${run.id}`);
    return ok({ issueId: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create a bug from the failed test.");
  }
}

export async function createInitiativeAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = initiativeWriteSchema.safeParse({
      name: field(formData, "name"),
      description: field(formData, "description"),
      ownerId: field(formData, "ownerId"),
      businessValue: field(formData, "businessValue"),
      startDate: field(formData, "startDate"),
      targetDate: field(formData, "targetDate"),
      status: field(formData, "status") || "PLANNED",
      projectId: field(formData, "projectId"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid initiative.");
    }
    const { actor } = await requireProjectManager(parsed.data.projectId);
    const created = await db.transaction(async (tx) => {
      const [initiative] = await tx
        .insert(projectInitiatives)
        .values({
          name: parsed.data.name,
          description: parsed.data.description,
          ownerId: parsed.data.ownerId ?? actor.id,
          businessValue: parsed.data.businessValue,
          startDate: parsed.data.startDate,
          targetDate: parsed.data.targetDate,
          status: parsed.data.status,
        })
        .returning({ id: projectInitiatives.id });
      await tx.insert(initiativeProjects).values({
        initiativeId: initiative.id,
        projectId: parsed.data.projectId,
      });
      return initiative;
    });
    revalidateDelivery(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the initiative.");
  }
}

export async function linkInitiativeEpicAction(formData: FormData): Promise<ActionResult<undefined>> {
  try {
    const parsed = initiativeEpicSchema.safeParse({
      initiativeId: field(formData, "initiativeId"),
      issueId: field(formData, "issueId"),
    });
    if (!parsed.success) {
      return fail("Invalid initiative epic.");
    }
    const issue = await getIssueById(parsed.data.issueId);
    if (!issue || issue.type !== "EPIC") {
      return fail("Only epics can be linked to an initiative.");
    }
    await requireProjectManager(issue.projectId);
    await db.insert(initiativeEpics).values(parsed.data).onConflictDoNothing();
    await db
      .insert(initiativeProjects)
      .values({ initiativeId: parsed.data.initiativeId, projectId: issue.projectId })
      .onConflictDoNothing();
    revalidateDelivery(issue.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to link the epic.");
  }
}

export async function getReleaseReadinessSnapshot(releaseId: string) {
  const release = await getReleaseById(releaseId);
  if (!release) {
    return null;
  }
  const [linked, checklist, failedTests] = await Promise.all([
    listReleaseIssues(releaseId),
    listReleaseChecklist(releaseId),
    countFailedExecutionsForRelease(releaseId),
  ]);
  return { release, linked, checklist, failedTests };
}
