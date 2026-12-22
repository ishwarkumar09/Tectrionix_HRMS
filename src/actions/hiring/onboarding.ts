"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { onboardingTasks } from "@/db/schema";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { getOnboardingCase, getOnboardingTask } from "@/db/queries/hiring";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { hasPermission, requireAnyPermission } from "@/lib/permissions";
import { organizationEffectiveDate } from "@/services/employees/history";
import { completeOnboardingIfReady } from "@/services/hiring/onboarding";
import { onboardingTaskStatusSchema } from "@/lib/validators/hiring";

function revalidateOnboarding(caseId: string) {
  revalidatePath("/people/onboarding");
  revalidatePath(`/people/onboarding/${caseId}`);
  revalidatePath("/people/my-onboarding");
}

export async function updateOnboardingTaskAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["onboarding.manage", "onboarding.read_self"]);
    const parsed = onboardingTaskStatusSchema.safeParse({
      taskId: formData.get("taskId"),
      status: formData.get("status"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid onboarding task.");
    }

    const task = await getOnboardingTask(parsed.data.taskId);
    if (!task) {
      return fail("Onboarding task not found.");
    }
    const onboardingCase = await getOnboardingCase(task.caseId);
    if (!onboardingCase) {
      return fail("Onboarding case not found.");
    }

    const viewer = await getEmployeeByUserId(actor.id);
    const canManage = hasPermission(actor, "onboarding.manage");
    const isOwner = viewer?.id && viewer.id === task.ownerEmployeeId;
    const isSubject = viewer?.id === onboardingCase.employeeId;
    if (!canManage && !isOwner && !(isSubject && task.ownerRole === "EMPLOYEE")) {
      return fail("You cannot update this onboarding task.");
    }

    await db
      .update(onboardingTasks)
      .set({
        status: parsed.data.status,
        completedAt: parsed.data.status === "PENDING" ? null : new Date(),
        completedByEmployeeId:
          parsed.data.status === "PENDING" ? null : viewer?.id ?? null,
      })
      .where(eq(onboardingTasks.id, task.id));

    await completeOnboardingIfReady(
      onboardingCase.id,
      await organizationEffectiveDate(),
    );

    await writeAuditLog({
      actorId: actor.id,
      action: "onboarding.task_updated",
      entityType: "onboarding_task",
      entityId: task.id,
      afterData: { status: parsed.data.status },
    });
    revalidateOnboarding(onboardingCase.id);
    return ok({ id: task.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update onboarding task.");
  }
}
