import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  approvalRequests,
  approvalSteps,
  employees,
  webhookEndpoints,
  workflowRunSteps,
  workflowRuns,
  workflows,
  workflowVersions,
} from "@/db/schema";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  isRegisteredAction,
  matchesConditions,
  parseWorkflowDefinition,
} from "@/lib/automation-constants";
import { writeAuditLog } from "@/lib/audit";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";

export type WorkflowPayload = Record<string, string>;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function uuidOrNull(value?: string | null) {
  return value && UUID_PATTERN.test(value) ? value : null;
}

async function notifyUser(input: {
  userId: string;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  dedupeKey: string;
}) {
  await writeNotification({
    userId: input.userId,
    type: "workflow.notification",
    title: input.title,
    message: input.message,
    entityType: input.entityType ?? "workflow_run",
    entityId: uuidOrNull(input.entityId),
    dedupeKey: input.dedupeKey,
  });
}

async function resolveRecipientUserId(payload: WorkflowPayload, actorUserId?: string | null) {
  if (payload.userId) {
    return payload.userId;
  }
  if (payload.employeeId) {
    const [employee] = await db
      .select({ userId: employees.userId })
      .from(employees)
      .where(eq(employees.id, payload.employeeId))
      .limit(1);
    if (employee) {
      return employee.userId;
    }
  }
  return actorUserId ?? null;
}

async function resolveApproverEmployeeId(payload: WorkflowPayload) {
  if (payload.approverEmployeeId) {
    return payload.approverEmployeeId;
  }
  if (payload.employeeId) {
    const [employee] = await db
      .select({ managerId: employees.managerId })
      .from(employees)
      .where(eq(employees.id, payload.employeeId))
      .limit(1);
    if (employee?.managerId) {
      return employee.managerId;
    }
  }
  const [fallback] = await db.select({ id: employees.id }).from(employees).limit(1);
  return fallback?.id ?? null;
}

async function executeAction(input: {
  key: string;
  params: Record<string, string>;
  payload: WorkflowPayload;
  runId: string;
  actorUserId?: string | null;
  dryRun: boolean;
}) {
  if (!isRegisteredAction(input.key)) {
    throw new Error(`Action ${input.key} is not in the validated registry.`);
  }
  if (input.dryRun) {
    return { skipped: false, dryRun: true, action: input.key };
  }
  if (input.key === "notify.send" || input.key === "reminder.create") {
    const userId = await resolveRecipientUserId(input.payload, input.actorUserId);
    if (!userId) {
      return { skipped: true, reason: "No recipient user." };
    }
    await notifyUser({
      userId,
      title: input.params.title || (input.key === "reminder.create" ? "Reminder" : "Workflow notification"),
      message: input.params.message || "A workflow action ran.",
      entityType: input.payload.entityType,
      entityId: input.payload.entityId,
      dedupeKey: notificationDedupeKey(input.key, input.runId, userId),
    });
    return { notified: userId };
  }
  if (input.key === "approval.assign") {
    const approverEmployeeId = await resolveApproverEmployeeId(input.payload);
    const [request] = await db
      .insert(approvalRequests)
      .values({
        workflowRunId: input.runId,
        entityType: input.payload.entityType || "workflow",
        entityId: input.payload.entityId || input.runId,
        title: input.params.message || "Workflow approval",
        requestedByUserId: input.actorUserId ?? null,
      })
      .returning({ id: approvalRequests.id });
    await db.insert(approvalSteps).values({
      requestId: request.id,
      level: 1,
      approverEmployeeId,
    });
    if (approverEmployeeId) {
      const [approver] = await db
        .select({ userId: employees.userId })
        .from(employees)
        .where(eq(employees.id, approverEmployeeId))
        .limit(1);
      if (approver) {
        await notifyUser({
          userId: approver.userId,
          title: "Approval assigned",
          message: input.params.message || "A workflow approval needs your decision.",
          entityType: "approval_request",
          entityId: request.id,
          dedupeKey: notificationDedupeKey("approval.assigned", request.id),
        });
      }
    }
    return { approvalRequestId: request.id };
  }
  if (input.key === "email.send") {
    if (!process.env.SMTP_URL) {
      return { skipped: true, reason: "Email delivery is not configured." };
    }
    return { skipped: true, reason: "Email provider adapter is defined but not connected." };
  }
  if (
    input.key === "issue.assign" ||
    input.key === "issue.status" ||
    input.key === "issue.priority" ||
    input.key === "issue.label" ||
    input.key === "issue.comment" ||
    input.key === "issue.subtask"
  ) {
    const { executeProjectWorkflowAction } = await import("@/services/automation/project-actions");
    return executeProjectWorkflowAction({
      key: input.key,
      params: input.params,
      payload: input.payload,
      actorUserId: input.actorUserId,
    });
  }
  if (input.key === "webhook.trigger") {
    const endpoints = await db
      .select()
      .from(webhookEndpoints)
      .where(eq(webhookEndpoints.isActive, true));
    if (endpoints.length === 0) {
      return { skipped: true, reason: "No active webhook endpoints." };
    }
    const results = [];
    for (const endpoint of endpoints) {
      const body = JSON.stringify({
        event: input.payload.trigger ?? "workflow",
        entityType: input.payload.entityType,
        entityId: input.payload.entityId,
      });
      const signature = endpoint.secretHash;
      try {
        const response = await fetch(endpoint.url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-tectrionix-signature": signature,
          },
          body,
        });
        results.push({ id: endpoint.id, status: response.status });
      } catch (error) {
        results.push({
          id: endpoint.id,
          error: error instanceof Error ? error.message : "Webhook failed",
        });
      }
    }
    return { results };
  }
  throw new Error(`Action ${input.key} is not implemented.`);
}

export async function executeWorkflowRun(runId: string) {
  const [run] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
  if (!run) {
    throw new Error("Workflow run not found.");
  }
  const version = await db
    .select()
    .from(workflowVersions)
    .where(and(eq(workflowVersions.workflowId, run.workflowId), eq(workflowVersions.version, run.version)))
    .limit(1);
  const definition = parseWorkflowDefinition(version[0]?.definition);
  await db
    .update(workflowRuns)
    .set({ status: "RUNNING", startedAt: new Date(), error: null })
    .where(eq(workflowRuns.id, runId));

  const payload: WorkflowPayload = {
    trigger: run.trigger,
    entityType: run.entityType ?? "",
    entityId: run.entityId ?? "",
    ...((run.payload ?? {}) as WorkflowPayload),
  };

  try {
    let index = 0;
    if (definition.approvalLevels > 0) {
      const output = await executeAction({
        key: "approval.assign",
        params: { message: "Workflow approval required" },
        payload,
        runId,
        actorUserId: typeof payload.userId === "string" ? payload.userId : null,
        dryRun: run.dryRun,
      });
      await db.insert(workflowRunSteps).values({
        runId,
        stepIndex: index,
        actionKey: "approval.assign",
        status: run.dryRun ? "DRY_RUN" : "SUCCEEDED",
        output,
      });
      index += 1;
    }
    for (const action of definition.actions) {
      const output = await executeAction({
        key: action.key,
        params: action.params,
        payload,
        runId,
        actorUserId: typeof payload.userId === "string" ? payload.userId : null,
        dryRun: run.dryRun,
      });
      await db.insert(workflowRunSteps).values({
        runId,
        stepIndex: index,
        actionKey: action.key,
        status: run.dryRun ? "DRY_RUN" : "SUCCEEDED",
        input: action.params,
        output,
      });
      index += 1;
    }
    await db
      .update(workflowRuns)
      .set({
        status: run.dryRun ? "DRY_RUN" : "SUCCEEDED",
        finishedAt: new Date(),
      })
      .where(eq(workflowRuns.id, runId));
  } catch (error) {
    await db
      .update(workflowRuns)
      .set({
        status: "FAILED",
        error: "Workflow action failed.",
        finishedAt: new Date(),
      })
      .where(eq(workflowRuns.id, runId));
    throw error;
  }
}

export async function dispatchWorkflowTrigger(input: {
  trigger: string;
  entityType: string;
  entityId: string;
  payload?: WorkflowPayload;
  actorUserId?: string | null;
  dryRun?: boolean;
  workflowId?: string;
}) {
  const active = await db
    .select()
    .from(workflows)
    .where(
      input.workflowId
        ? eq(workflows.id, input.workflowId)
        : and(eq(workflows.trigger, input.trigger), eq(workflows.status, "ACTIVE")),
    );
  const results = [];
  for (const workflow of active) {
    if (!input.dryRun && workflow.status !== "ACTIVE" && !input.workflowId) {
      continue;
    }
    if (workflow.projectId && (input.payload?.projectId ?? "") !== workflow.projectId) {
      results.push({ workflowId: workflow.id, status: "SKIPPED" });
      continue;
    }
    const [version] = await db
      .select()
      .from(workflowVersions)
      .where(
        and(
          eq(workflowVersions.workflowId, workflow.id),
          eq(workflowVersions.version, workflow.currentVersion),
        ),
      )
      .limit(1);
    if (!version) {
      continue;
    }
    const definition = parseWorkflowDefinition(version.definition);
    const payload: WorkflowPayload = {
      trigger: input.trigger,
      entityType: input.entityType,
      entityId: input.entityId,
      ...(input.payload ?? {}),
    };
    if (!matchesConditions(payload, definition.conditions)) {
      results.push({ workflowId: workflow.id, status: "SKIPPED" });
      continue;
    }
    const eventKey = payload.eventKey || String(workflow.currentVersion);
    const idempotencyKey = input.dryRun
      ? `${workflow.id}:dry:${input.trigger}:${input.entityId}:${Date.now()}`
      : `${workflow.id}:${input.trigger}:${input.entityType}:${input.entityId}:${eventKey}`;
    const inserted = await db
      .insert(workflowRuns)
      .values({
        workflowId: workflow.id,
        version: workflow.currentVersion,
        trigger: input.trigger,
        entityType: input.entityType,
        entityId: input.entityId,
        status: definition.delayHours > 0 && !input.dryRun ? "PENDING" : "PENDING",
        dryRun: Boolean(input.dryRun),
        idempotencyKey,
        payload,
      })
      .onConflictDoNothing()
      .returning({ id: workflowRuns.id });
    if (!inserted[0]) {
      results.push({ workflowId: workflow.id, status: "DUPLICATE" });
      continue;
    }
    if (definition.delayHours > 0 && !input.dryRun) {
      results.push({ workflowId: workflow.id, runId: inserted[0].id, status: "PENDING" });
      continue;
    }
    await executeWorkflowRun(inserted[0].id);
    results.push({ workflowId: workflow.id, runId: inserted[0].id, status: "SUCCEEDED" });
  }
  await writeAuditLog({
    actorId: input.actorUserId ?? null,
    action: input.dryRun ? "workflow.dry_run" : "workflow.dispatched",
    entityType: "workflow",
    entityId: input.workflowId ?? input.entityId,
    afterData: { trigger: input.trigger, results },
  });
  return results;
}

export async function retryWorkflowRun(runId: string) {
  const [run] = await db.select().from(workflowRuns).where(eq(workflowRuns.id, runId)).limit(1);
  if (!run) {
    throw new Error("Workflow run not found.");
  }
  if (run.status !== "FAILED") {
    throw new Error("Only failed runs can be retried.");
  }
  await db.delete(workflowRunSteps).where(eq(workflowRunSteps.runId, runId));
  await db
    .update(workflowRuns)
    .set({ attempt: run.attempt + 1, status: "PENDING", error: null, finishedAt: null })
    .where(eq(workflowRuns.id, runId));
  await executeWorkflowRun(runId);
}

export async function decideApproval(input: {
  requestId: string;
  actorUserId: string;
  decision: "APPROVED" | "REJECTED";
  comment?: string | null;
  manage: boolean;
}) {
  const [request] = await db
    .select()
    .from(approvalRequests)
    .where(eq(approvalRequests.id, input.requestId))
    .limit(1);
  if (!request || request.status !== "PENDING") {
    throw new Error("This approval is not pending.");
  }
  const actorEmployee = await getEmployeeByUserId(input.actorUserId);
  const [step] = await db
    .select()
    .from(approvalSteps)
    .where(
      and(eq(approvalSteps.requestId, request.id), eq(approvalSteps.level, request.currentLevel)),
    )
    .limit(1);
  if (!step || step.status !== "PENDING") {
    throw new Error("No pending approval step.");
  }
  if (!input.manage && step.approverEmployeeId !== actorEmployee?.id) {
    throw new Error("You cannot act on this approval.");
  }
  await db
    .update(approvalSteps)
    .set({
      status: input.decision,
      comment: input.comment ?? null,
      decidedAt: new Date(),
    })
    .where(eq(approvalSteps.id, step.id));
  if (input.decision === "REJECTED") {
    await db
      .update(approvalRequests)
      .set({ status: "REJECTED", updatedAt: new Date() })
      .where(eq(approvalRequests.id, request.id));
  } else {
    const remaining = await db
      .select()
      .from(approvalSteps)
      .where(and(eq(approvalSteps.requestId, request.id), eq(approvalSteps.status, "PENDING")));
    if (remaining.length === 0) {
      await db
        .update(approvalRequests)
        .set({ status: "APPROVED", updatedAt: new Date() })
        .where(eq(approvalRequests.id, request.id));
    } else {
      await db
        .update(approvalRequests)
        .set({ currentLevel: request.currentLevel + 1, updatedAt: new Date() })
        .where(eq(approvalRequests.id, request.id));
    }
  }
  await writeAuditLog({
    actorId: input.actorUserId,
    action: `approval.${input.decision.toLowerCase()}`,
    entityType: "approval_request",
    entityId: request.id,
  });
}

export async function safeDispatchWorkflowTrigger(
  input: Parameters<typeof dispatchWorkflowTrigger>[0],
) {
  try {
    await dispatchWorkflowTrigger(input);
  } catch {
    // Domain actions must succeed even if a workflow run fails.
  }
}

export async function dispatchProjectWorkflow(input: {
  trigger: string;
  projectId: string;
  entityType: string;
  entityId: string;
  actorUserId?: string | null;
  payload?: WorkflowPayload;
}) {
  if (input.payload?.fromAutomation === "true") {
    return;
  }
  await safeDispatchWorkflowTrigger({
    trigger: input.trigger,
    entityType: input.entityType,
    entityId: input.entityId,
    actorUserId: input.actorUserId,
    payload: {
      projectId: input.projectId,
      issueId: input.entityType === "issue" ? input.entityId : input.payload?.issueId ?? "",
      userId: input.actorUserId ?? "",
      eventKey: `${input.trigger}:${input.entityId}:${Date.now()}`,
      ...(input.payload ?? {}),
    },
  });
}