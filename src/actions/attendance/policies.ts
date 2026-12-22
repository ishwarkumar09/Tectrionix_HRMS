"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  attendancePolicies,
  employeeAttendancePolicies,
} from "@/db/schema";
import {
  getAttendancePolicyById,
  listEmployeePolicyAssignments,
  listEmployeesInDepartment,
} from "@/db/queries/attendance";
import { getEmployeeRecord } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { normalizeWeekOffDays } from "@/lib/attendance-break-policy";
import {
  findOverlappingAssignment,
  previousDate,
} from "@/lib/attendance-policy-overlap";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import {
  attendancePolicyAssignSchema,
  attendancePolicyWriteSchema,
} from "@/lib/validators/attendance";

function revalidatePolicies() {
  revalidatePath("/attendance/policies");
  revalidatePath("/attendance/my-attendance");
  revalidatePath("/");
}

function parsePolicyForm(formData: FormData) {
  return attendancePolicyWriteSchema.safeParse({
    name: formData.get("name"),
    timezone: formData.get("timezone"),
    workStartTime: formData.get("workStartTime"),
    workEndTime: formData.get("workEndTime"),
    gracePeriodMinutes: formData.get("gracePeriodMinutes"),
    requiredWorkMinutes: formData.get("requiredWorkMinutes"),
    halfDayThresholdMinutes: formData.get("halfDayThresholdMinutes") ?? "",
    weekOffDays: formData.getAll("weekOffDays"),
    requireEndBreakBeforeCheckout:
      formData.get("requireEndBreakBeforeCheckout") === "on",
    unpaidBreakTypes: formData.getAll("unpaidBreakTypes"),
    maxBreakMinutes: formData.get("maxBreakMinutes") ?? "",
    allowRemoteAttendance: formData.get("allowRemoteAttendance") === "on",
    overtimeEnabled: formData.get("overtimeEnabled") === "on",
    overtimeAfterMinutes: formData.get("overtimeAfterMinutes") ?? 0,
    minOvertimeMinutes: formData.get("minOvertimeMinutes") ?? 30,
    overtimeRequiresApproval: formData.get("overtimeRequiresApproval") === "on",
    flexibleSchedule: formData.get("flexibleSchedule") === "on",
    crossesMidnight: formData.get("crossesMidnight") === "on",
    correctionApprovalLevels: formData.get("correctionApprovalLevels") ?? 1,
    requireCorrectionAttachment: formData.get("requireCorrectionAttachment") === "on",
    allowedIpCidrs: String(formData.get("allowedIpCidrs") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    isDefault: formData.get("isDefault") === "on",
  });
}

async function clearOtherDefaults(exceptId?: string) {
  const policies = await db.select({ id: attendancePolicies.id }).from(attendancePolicies);
  for (const policy of policies) {
    if (policy.id !== exceptId) {
      await db
        .update(attendancePolicies)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(attendancePolicies.id, policy.id));
    }
  }
}

export async function createAttendancePolicyAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("attendance.manage");
    const parsed = parsePolicyForm(formData);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid attendance policy.");
    }

    if (parsed.data.isDefault) {
      await clearOtherDefaults();
    }

    const [created] = await db
      .insert(attendancePolicies)
      .values({
        name: parsed.data.name,
        timezone: parsed.data.timezone,
        workStartTime: `${parsed.data.workStartTime}:00`,
        workEndTime: `${parsed.data.workEndTime}:00`,
        gracePeriodMinutes: parsed.data.gracePeriodMinutes,
        requiredWorkMinutes: parsed.data.requiredWorkMinutes,
        halfDayThresholdMinutes: parsed.data.halfDayThresholdMinutes,
        weekOffDays: normalizeWeekOffDays(parsed.data.weekOffDays),
        breakPolicy: {
          requireEndBreakBeforeCheckout: parsed.data.requireEndBreakBeforeCheckout,
          unpaidBreakTypes: parsed.data.unpaidBreakTypes,
          maxBreakMinutes: parsed.data.maxBreakMinutes,
        },
        allowRemoteAttendance: parsed.data.allowRemoteAttendance,
        overtimeEnabled: parsed.data.overtimeEnabled,
        overtimeAfterMinutes: parsed.data.overtimeAfterMinutes,
        minOvertimeMinutes: parsed.data.minOvertimeMinutes,
        overtimeRequiresApproval: parsed.data.overtimeRequiresApproval,
        flexibleSchedule: parsed.data.flexibleSchedule,
        crossesMidnight: parsed.data.crossesMidnight,
        correctionApprovalLevels: parsed.data.correctionApprovalLevels,
        requireCorrectionAttachment: parsed.data.requireCorrectionAttachment,
        allowedIpCidrs: parsed.data.allowedIpCidrs,
        isDefault: parsed.data.isDefault,
      })
      .returning({ id: attendancePolicies.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "attendance.policy_created",
      entityType: "attendance_policy",
      entityId: created.id,
      afterData: parsed.data,
    });

    revalidatePolicies();
    return ok({ id: created.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to create the policy.",
    );
  }
}

export async function updateAttendancePolicyAction(
  policyId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("attendance.manage");
    const existing = await getAttendancePolicyById(policyId);
    if (!existing) {
      return fail("Attendance policy not found.");
    }

    const parsed = parsePolicyForm(formData);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid attendance policy.");
    }

    if (parsed.data.isDefault) {
      await clearOtherDefaults(policyId);
    }

    await db
      .update(attendancePolicies)
      .set({
        name: parsed.data.name,
        timezone: parsed.data.timezone,
        workStartTime: `${parsed.data.workStartTime}:00`,
        workEndTime: `${parsed.data.workEndTime}:00`,
        gracePeriodMinutes: parsed.data.gracePeriodMinutes,
        requiredWorkMinutes: parsed.data.requiredWorkMinutes,
        halfDayThresholdMinutes: parsed.data.halfDayThresholdMinutes,
        weekOffDays: normalizeWeekOffDays(parsed.data.weekOffDays),
        breakPolicy: {
          requireEndBreakBeforeCheckout: parsed.data.requireEndBreakBeforeCheckout,
          unpaidBreakTypes: parsed.data.unpaidBreakTypes,
          maxBreakMinutes: parsed.data.maxBreakMinutes,
        },
        allowRemoteAttendance: parsed.data.allowRemoteAttendance,
        overtimeEnabled: parsed.data.overtimeEnabled,
        overtimeAfterMinutes: parsed.data.overtimeAfterMinutes,
        minOvertimeMinutes: parsed.data.minOvertimeMinutes,
        overtimeRequiresApproval: parsed.data.overtimeRequiresApproval,
        flexibleSchedule: parsed.data.flexibleSchedule,
        crossesMidnight: parsed.data.crossesMidnight,
        correctionApprovalLevels: parsed.data.correctionApprovalLevels,
        requireCorrectionAttachment: parsed.data.requireCorrectionAttachment,
        allowedIpCidrs: parsed.data.allowedIpCidrs,
        isDefault: parsed.data.isDefault || existing.isDefault,
        updatedAt: new Date(),
      })
      .where(eq(attendancePolicies.id, policyId));

    await writeAuditLog({
      actorId: actor.id,
      action: "attendance.policy_updated",
      entityType: "attendance_policy",
      entityId: policyId,
      beforeData: existing,
      afterData: parsed.data,
    });

    revalidatePolicies();
    return ok({ id: policyId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update the policy.",
    );
  }
}

async function assignPolicyToEmployee(input: {
  employeeId: string;
  policyId: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}) {
  const existing = await listEmployeePolicyAssignments(input.employeeId);
  const open = existing.find((item) => item.effectiveTo === null);

  if (
    open &&
    open.effectiveFrom < input.effectiveFrom &&
    (!input.effectiveTo || open.effectiveFrom <= input.effectiveTo)
  ) {
    await db
      .update(employeeAttendancePolicies)
      .set({ effectiveTo: previousDate(input.effectiveFrom) })
      .where(eq(employeeAttendancePolicies.id, open.id));
  }

  const remaining = await listEmployeePolicyAssignments(input.employeeId);
  const overlap = findOverlappingAssignment(
    {
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
    },
    remaining,
  );
  if (overlap) {
    throw new Error(
      "That assignment overlaps an existing policy assignment for this employee.",
    );
  }

  const [created] = await db
    .insert(employeeAttendancePolicies)
    .values({
      employeeId: input.employeeId,
      policyId: input.policyId,
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
    })
    .returning({ id: employeeAttendancePolicies.id });

  return created.id;
}

export async function assignAttendancePolicyAction(
  formData: FormData,
): Promise<ActionResult<{ assigned: number }>> {
  try {
    const actor = await requirePermission("attendance.manage");
    const parsed = attendancePolicyAssignSchema.safeParse({
      policyId: formData.get("policyId"),
      employeeId: formData.get("employeeId") ?? "",
      departmentId: formData.get("departmentId") ?? "",
      effectiveFrom: formData.get("effectiveFrom"),
      effectiveTo: formData.get("effectiveTo") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid policy assignment.");
    }

    const policy = await getAttendancePolicyById(parsed.data.policyId);
    if (!policy) {
      return fail("Attendance policy not found.");
    }

    const employeeIds: string[] = [];
    if (parsed.data.employeeId) {
      const employee = await getEmployeeRecord(parsed.data.employeeId);
      if (!employee) {
        return fail("Choose a valid employee.");
      }
      employeeIds.push(employee.id);
    }
    if (parsed.data.departmentId) {
      const members = await listEmployeesInDepartment(parsed.data.departmentId);
      employeeIds.push(...members.map((member) => member.id));
    }

    const uniqueIds = [...new Set(employeeIds)];
    if (uniqueIds.length === 0) {
      return fail("No employees matched that assignment.");
    }

    for (const employeeId of uniqueIds) {
      await assignPolicyToEmployee({
        employeeId,
        policyId: parsed.data.policyId,
        effectiveFrom: parsed.data.effectiveFrom,
        effectiveTo: parsed.data.effectiveTo ?? null,
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "attendance.policy_assigned",
      entityType: "attendance_policy",
      entityId: parsed.data.policyId,
      afterData: {
        employeeIds: uniqueIds,
        departmentId: parsed.data.departmentId ?? null,
        effectiveFrom: parsed.data.effectiveFrom,
        effectiveTo: parsed.data.effectiveTo ?? null,
      },
    });

    revalidatePolicies();
    return ok({ assigned: uniqueIds.length });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to assign the policy.",
    );
  }
}
