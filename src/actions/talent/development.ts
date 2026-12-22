"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  careerPaths,
  criticalRoles,
  developmentPlanItems,
  developmentPlans,
  employeeSkills,
  skills,
  successionCandidates,
} from "@/db/schema";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { getDevelopmentPlan } from "@/db/queries/talent";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { hasPermission, requireAnyPermission, requirePermission } from "@/lib/permissions";
import {
  careerPathWriteSchema,
  criticalRoleWriteSchema,
  developmentItemWriteSchema,
  developmentPlanWriteSchema,
  employeeSkillWriteSchema,
  skillWriteSchema,
  successionCandidateWriteSchema,
} from "@/lib/validators/talent";
import { organizationEffectiveDate } from "@/services/employees/history";

function revalidateDevelopment() {
  revalidatePath("/talent/my-skills");
  revalidatePath("/talent/skills");
  revalidatePath("/talent/career");
  revalidatePath("/talent/succession");
  revalidatePath("/talent/reports");
}

export async function createSkillAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("skills.manage");
    const parsed = skillWriteSchema.safeParse({
      name: formData.get("name"),
      category: formData.get("category"),
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid skill.");
    }
    const [created] = await db.insert(skills).values(parsed.data).returning({ id: skills.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "skills.created",
      entityType: "skill",
      entityId: created.id,
    });
    revalidateDevelopment();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create skill.");
  }
}

export async function assessEmployeeSkillAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission([
      "skills.manage",
      "skills.read_self",
      "performance.review",
    ]);
    const parsed = employeeSkillWriteSchema.safeParse({
      employeeId: formData.get("employeeId") || undefined,
      skillId: formData.get("skillId"),
      level: formData.get("level"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid skill assessment.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    const employeeId = parsed.data.employeeId ?? viewer?.id;
    if (!employeeId) {
      return fail("A linked employee record is required.");
    }
    if (employeeId !== viewer?.id && !hasPermission(actor, "skills.manage")) {
      if (!hasPermission(actor, "performance.review") || !viewer) {
        return fail("You can assess only your own skills.");
      }
      const links = await listManagerLinks();
      const visible = visibleEmployeeIds(actor, viewer.id, links);
      if (visible && !visible.has(employeeId)) {
        return fail("You can assess only your team.");
      }
    }
    const today = await organizationEffectiveDate();
    await db
      .insert(employeeSkills)
      .values({
        employeeId,
        skillId: parsed.data.skillId,
        level: parsed.data.level,
        notes: parsed.data.notes,
        assessedByEmployeeId: viewer?.id ?? null,
        assessedOn: today,
      })
      .onConflictDoUpdate({
        target: [employeeSkills.employeeId, employeeSkills.skillId],
        set: {
          level: parsed.data.level,
          notes: parsed.data.notes,
          assessedByEmployeeId: viewer?.id ?? null,
          assessedOn: today,
        },
      });
    revalidateDevelopment();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save skill.");
  }
}

export async function createCareerPathAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requirePermission("skills.manage");
    const parsed = careerPathWriteSchema.safeParse({
      name: formData.get("name"),
      fromDesignationId: formData.get("fromDesignationId") ?? "",
      toDesignationId: formData.get("toDesignationId") ?? "",
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid career path.");
    }
    const [created] = await db
      .insert(careerPaths)
      .values(parsed.data)
      .returning({ id: careerPaths.id });
    revalidateDevelopment();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create career path.");
  }
}

export async function createDevelopmentPlanAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["skills.manage", "career.read_self", "performance.review"]);
    const parsed = developmentPlanWriteSchema.safeParse({
      employeeId: formData.get("employeeId"),
      title: formData.get("title"),
      targetDate: formData.get("targetDate") ?? "",
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid development plan.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    if (
      parsed.data.employeeId !== viewer?.id &&
      !hasPermission(actor, "skills.manage") &&
      !hasPermission(actor, "performance.review")
    ) {
      return fail("You can create a plan only for yourself.");
    }
    const [created] = await db
      .insert(developmentPlans)
      .values(parsed.data)
      .returning({ id: developmentPlans.id });
    revalidateDevelopment();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create plan.");
  }
}

export async function createDevelopmentItemAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAnyPermission(["skills.manage", "career.read_self", "performance.review"]);
    const parsed = developmentItemWriteSchema.safeParse({
      planId: formData.get("planId"),
      title: formData.get("title"),
      skillId: formData.get("skillId") ?? "",
      courseId: formData.get("courseId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid plan item.");
    }
    const plan = await getDevelopmentPlan(parsed.data.planId);
    if (!plan) {
      return fail("Development plan not found.");
    }
    const [created] = await db
      .insert(developmentPlanItems)
      .values(parsed.data)
      .returning({ id: developmentPlanItems.id });
    revalidateDevelopment();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add plan item.");
  }
}

export async function completeDevelopmentItemAction(
  itemId: string,
): Promise<ActionResult> {
  try {
    await requireAnyPermission(["skills.manage", "career.read_self", "performance.review"]);
    await db
      .update(developmentPlanItems)
      .set({ status: "DONE" })
      .where(eq(developmentPlanItems.id, itemId));
    revalidateDevelopment();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update item.");
  }
}

export async function createCriticalRoleAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("succession.manage");
    const parsed = criticalRoleWriteSchema.safeParse({
      title: formData.get("title"),
      designationId: formData.get("designationId") ?? "",
      departmentId: formData.get("departmentId") ?? "",
      incumbentEmployeeId: formData.get("incumbentEmployeeId") ?? "",
      riskLevel: formData.get("riskLevel") ?? "MEDIUM",
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid critical role.");
    }
    const [created] = await db
      .insert(criticalRoles)
      .values(parsed.data)
      .returning({ id: criticalRoles.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "succession.role_created",
      entityType: "critical_role",
      entityId: created.id,
    });
    revalidateDevelopment();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create critical role.");
  }
}

export async function addSuccessionCandidateAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requirePermission("succession.manage");
    const parsed = successionCandidateWriteSchema.safeParse({
      roleId: formData.get("roleId"),
      employeeId: formData.get("employeeId"),
      readiness: formData.get("readiness"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid successor.");
    }
    const [created] = await db
      .insert(successionCandidates)
      .values(parsed.data)
      .returning({ id: successionCandidates.id });
    revalidateDevelopment();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add successor.");
  }
}

export async function removeSuccessionCandidateAction(
  candidateId: string,
): Promise<ActionResult> {
  try {
    await requirePermission("succession.manage");
    await db
      .delete(successionCandidates)
      .where(and(eq(successionCandidates.id, candidateId)));
    revalidateDevelopment();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to remove successor.");
  }
}
