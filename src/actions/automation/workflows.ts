"use server";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { workflowVersions, workflows } from "@/db/schema";
import { getWorkflow } from "@/db/queries/automation";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { parseWorkflowDefinition } from "@/lib/automation-constants";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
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
    const actor = await requirePermission("workflows.manage");
    const parsed = workflowWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      trigger: formData.get("trigger"),
      conditionField: formData.get("conditionField") ?? "",
      conditionOp: formData.get("conditionOp") ?? "eq",
      conditionValue: formData.get("conditionValue") ?? "",
      actionKey: formData.get("actionKey"),
      actionMessage: formData.get("actionMessage"),
      approvalLevels: formData.get("approvalLevels") ?? 0,
      delayHours: formData.get("delayHours") ?? 0,
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid workflow.");
    }
    const definition = parseWorkflowDefinition({
      conditions:
        parsed.data.conditionField && parsed.data.conditionValue
          ? [
              {
                field: parsed.data.conditionField,
                op: parsed.data.conditionOp,
                value: parsed.data.conditionValue,
              },
            ]
          : [],
      actions: [
        {
          key: parsed.data.actionKey,
          params: { message: parsed.data.actionMessage, title: parsed.data.name },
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
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create workflow.");
  }
}

export async function setWorkflowStatusAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("workflows.manage");
    const parsed = workflowStatusSchema.safeParse({
      workflowId: formData.get("workflowId"),
      status: formData.get("status"),
    });
    if (!parsed.success) {
      return fail("Invalid workflow status.");
    }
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
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update workflow.");
  }
}

export async function testWorkflowAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("workflows.run");
    const workflowId = String(formData.get("workflowId") ?? "");
    const dryRun = formData.get("dryRun") === "on" || formData.get("dryRun") === "true";
    const workflow = await getWorkflow(workflowId);
    if (!workflow) {
      return fail("Workflow not found.");
    }
    await dispatchWorkflowTrigger({
      trigger: workflow.trigger,
      entityType: "workflow_test",
      entityId: randomUUID(),
      payload: { status: "TEST", employeeId: "", userId: actor.id },
      actorUserId: actor.id,
      dryRun,
      workflowId: workflow.id,
    });
    revalidateAutomation();
    revalidatePath(`/automation/workflows/${workflow.id}`);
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
