"use server";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { workflowVersions, workflows } from "@/db/schema";
import { getWorkflow } from "@/db/queries/automation";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { parseWorkflowDefinition } from "@/lib/automation-constants";
import { writeAuditLog } from "@/lib/audit";
import { requireAuth, requirePermission } from "@/lib/permissions";

import { hasPermission } from "@/lib/permission-check";
import { canManageAutomation } from "@/lib/project-access";
import {
  workflowStatusSchema,
  workflowWriteSchema,
} from "@/lib/validators/automation";
import {
  dispatchWorkflowTrigger,
  retryWorkflowRun,
} from "@/services/automation/engine";

function revalidateAutomation() {
  revalidatePath("/automation/workflows");
  revalidatePath("/automation/approvals");
}

export async function createWorkflowAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = workflowWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      trigger: formData.get("trigger"),
      conditionField: formData.get("conditionField") ?? "",
      conditionOp: formData.get("conditionOp") ?? "eq",
      conditionValue: formData.get("conditionValue") ?? "",
      actionKey: formData.get("actionKey"),
      actionMessage: formData.get("actionMessage"),
      actionParam: formData.get("actionParam") ?? "",
      projectId: formData.get("projectId") ?? "",
      approvalLevels: formData.get("approvalLevels") ?? 0,
      delayHours: formData.get("delayHours") ?? 0,
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid workflow.");
    }
    if (parsed.data.projectId) {
      const project = await getProjectById(parsed.data.projectId);
      if (!project || project.archivedAt) {
        return fail("Project not found.");
      }
      const membership = await getProjectMembership(project.id, actor.id);
      if (!canManageAutomation(actor, membership?.role ?? null)) {
        return fail("You cannot manage automation for this project.");
      }
    } else if (!hasPermission(actor, "workflows.manage")) {
      return fail("You cannot create organization workflows.");
    }
    const conditions = [];
    if (parsed.data.projectId) {
      conditions.push({ field: "projectId", op: "eq" as const, value: parsed.data.projectId });
    }
    if (parsed.data.conditionField && parsed.data.conditionValue) {
      conditions.push({
        field: parsed.data.conditionField,
        op: parsed.data.conditionOp,
        value: parsed.data.conditionValue,
      });
    }
    const definition = parseWorkflowDefinition({
      conditions,
      actions: [
        {
          key: parsed.data.actionKey,
          params: {
            message: parsed.data.actionMessage,
            title: parsed.data.name,
            value: parsed.data.actionParam ?? parsed.data.actionMessage,
          },
        },
      ],
      approvalLevels: parsed.data.approvalLevels,
      delayHours: parsed.data.delayHours,
    });
    const [created] = await db
      .insert(workflows)
      .values({
        name: parsed.data.name,
        description: parsed.data.description,
        trigger: parsed.data.trigger,
        projectId: parsed.data.projectId,
        createdByUserId: actor.id,
      })
      .returning({ id: workflows.id });
    await db.insert(workflowVersions).values({
      workflowId: created.id,
      version: 1,
      definition,
      createdByUserId: actor.id,
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "workflow.created",
      entityType: "workflow",
      entityId: created.id,
    });
    revalidateAutomation();
    if (parsed.data.projectId) {
      revalidatePath(`/projects/${parsed.data.projectId}/automation`);
    }
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create workflow.");
  }
}

async function requireWorkflowManage(workflowId: string) {
  const actor = await requireAuth();
  const workflow = await getWorkflow(workflowId);
  if (!workflow) {
    throw new Error("Workflow not found.");
  }
  if (workflow.projectId) {
    const membership = await getProjectMembership(workflow.projectId, actor.id);
    if (!canManageAutomation(actor, membership?.role ?? null) && !hasPermission(actor, "workflows.manage")) {
      throw new Error("You cannot manage this workflow.");
    }
    return { actor, workflow };
  }
  if (!hasPermission(actor, "workflows.manage")) {
    throw new Error("You cannot manage this workflow.");
  }
  return { actor, workflow };
}

export async function setWorkflowStatusAction(formData: FormData): Promise<ActionResult> {
  try {
    const parsed = workflowStatusSchema.safeParse({
      workflowId: formData.get("workflowId"),
      status: formData.get("status"),
    });
    if (!parsed.success) {
      return fail("Invalid workflow status.");
    }
    const { actor, workflow } = await requireWorkflowManage(parsed.data.workflowId);
    await db
      .update(workflows)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(workflows.id, parsed.data.workflowId));
    await writeAuditLog({
      actorId: actor.id,
      action: "workflow.status",
      entityType: "workflow",
      entityId: parsed.data.workflowId,
      afterData: { status: parsed.data.status },
    });
    revalidateAutomation();
    if (workflow.projectId) {
      revalidatePath(`/projects/${workflow.projectId}/automation`);
    }
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update workflow.");
  }
}

export async function testWorkflowAction(formData: FormData): Promise<ActionResult> {
  try {
    const workflowId = String(formData.get("workflowId") ?? "");
    const dryRun = formData.get("dryRun") === "on" || formData.get("dryRun") === "true";
    const { actor, workflow } = await requireWorkflowManage(workflowId);
    if (!workflow.projectId && !hasPermission(actor, "workflows.run") && !hasPermission(actor, "workflows.manage")) {
      return fail("You cannot test this workflow.");
    }
    await dispatchWorkflowTrigger({
      trigger: workflow.trigger,
      entityType: "workflow_test",
      entityId: randomUUID(),
      payload: {
        status: "TEST",
        employeeId: "",
        userId: actor.id,
        projectId: workflow.projectId ?? "",
        issueId: "",
        eventKey: `test:${workflow.id}:${Date.now()}`,
      },
      actorUserId: actor.id,
      dryRun,
      workflowId: workflow.id,
    });
    revalidateAutomation();
    revalidatePath(`/automation/workflows/${workflow.id}`);
    if (workflow.projectId) {
      revalidatePath(`/projects/${workflow.projectId}/automation`);
    }
    return ok(undefined);
  } catch {
    return fail("Unable to test workflow.");
  }
}

export async function retryWorkflowRunAction(formData: FormData): Promise<ActionResult> {
  try {
    await requirePermission("workflows.run");
    const runId = String(formData.get("runId") ?? "");
    await retryWorkflowRun(runId);
    revalidateAutomation();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to retry workflow.");
  }
}
