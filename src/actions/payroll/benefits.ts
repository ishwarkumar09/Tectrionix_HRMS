"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { benefitEnrollments, benefitPlans } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import { benefitEnrollSchema, benefitPlanWriteSchema } from "@/lib/validators/payroll";
import { organizationEffectiveDate } from "@/services/employees/history";

function revalidateBenefits() {
  revalidatePath("/payroll/benefits");
  revalidatePath("/payroll/my-benefits");
}

export async function createBenefitPlanAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("benefits.manage");
    const parsed = benefitPlanWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      employeeContribution: formData.get("employeeContribution") ?? "0",
      employerContribution: formData.get("employerContribution") ?? "0",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid benefit plan.");
    }
    const [created] = await db
      .insert(benefitPlans)
      .values(parsed.data)
      .returning({ id: benefitPlans.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "benefits.plan_created",
      entityType: "benefit_plan",
      entityId: created.id,
    });
    revalidateBenefits();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create benefit plan.");
  }
}

export async function enrollBenefitAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("benefits.manage");
    const parsed = benefitEnrollSchema.safeParse({
      planId: formData.get("planId"),
      employeeId: formData.get("employeeId"),
      startedOn: formData.get("startedOn"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid enrollment.");
    }
    const [existing] = await db
      .select({ id: benefitEnrollments.id })
      .from(benefitEnrollments)
      .where(
        and(
          eq(benefitEnrollments.planId, parsed.data.planId),
          eq(benefitEnrollments.employeeId, parsed.data.employeeId),
          eq(benefitEnrollments.status, "ACTIVE"),
        ),
      )
      .limit(1);
    if (existing) {
      return fail("This employee is already enrolled in the plan.");
    }
    const [created] = await db
      .insert(benefitEnrollments)
      .values({ ...parsed.data, status: "ACTIVE" })
      .returning({ id: benefitEnrollments.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "benefits.enrolled",
      entityType: "benefit_enrollment",
      entityId: created.id,
    });
    revalidateBenefits();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to enroll employee.");
  }
}

export async function endBenefitEnrollmentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("benefits.manage");
    const enrollmentId = String(formData.get("enrollmentId") ?? "");
    const today = await organizationEffectiveDate();
    await db
      .update(benefitEnrollments)
      .set({ status: "ENDED", endedOn: today, updatedAt: new Date() })
      .where(eq(benefitEnrollments.id, enrollmentId));
    await writeAuditLog({
      actorId: actor.id,
      action: "benefits.enrollment_ended",
      entityType: "benefit_enrollment",
      entityId: enrollmentId,
    });
    revalidateBenefits();
    return ok({ id: enrollmentId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to end enrollment.");
  }
}
