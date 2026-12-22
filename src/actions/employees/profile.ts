"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  employeeFinancialProfiles,
  employeePersonalProfiles,
  employeeProfessionalProfiles,
  employees,
  profileCorrectionRequests,
} from "@/db/schema";
import {
  getFinancialProfile,
  getPersonalProfile,
} from "@/db/queries/employee-profile";
import { getEmployeeByUserId, getEmployeeRecord, listManagerLinks } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { canViewEmployee } from "@/lib/employee-access";
import {
  canViewFinancialEmployeeFields,
  canViewSensitiveEmployeeFields,
} from "@/lib/employee-field-access";
import { requirePermission } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import {
  financialProfileSchema,
  personalProfileSchema,
  professionalProfileSchema,
  profileCorrectionSchema,
  splitList,
} from "@/lib/validators/employee-profile";

function revalidateEmployee(employeeId: string) {
  revalidatePath(`/people/employees/${employeeId}`);
  revalidatePath("/people/profile");
  revalidatePath("/people/corrections");
}

async function requireEmployeeViewer(employeeId: string) {
  const actor = await getCurrentUser();
  if (!actor) {
    throw new Error("You must be signed in to continue.");
  }
  const viewer = await getEmployeeByUserId(actor.id);
  const links = await listManagerLinks();
  if (!canViewEmployee(actor, employeeId, viewer?.id ?? null, links)) {
    throw new Error("You do not have permission to update this employee.");
  }
  return { actor, viewerId: viewer?.id ?? null };
}

export async function updatePersonalProfileAction(
  employeeId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const { actor, viewerId } = await requireEmployeeViewer(employeeId);
    const employee = await getEmployeeRecord(employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }
    const isSelf = viewerId === employeeId;
    if (!isSelf) {
      await requirePermission("employees.manage");
    }
    if (!canViewSensitiveEmployeeFields(actor, employeeId, viewerId) && !isSelf) {
      return fail("You cannot edit personal information for this employee.");
    }

    const parsed = personalProfileSchema.safeParse({
      dateOfBirth: formData.get("dateOfBirth") ?? "",
      gender: formData.get("gender") ?? "",
      personalEmail: formData.get("personalEmail") ?? "",
      addressLine1: formData.get("addressLine1") ?? "",
      addressLine2: formData.get("addressLine2") ?? "",
      city: formData.get("city") ?? "",
      state: formData.get("state") ?? "",
      postalCode: formData.get("postalCode") ?? "",
      country: formData.get("country") ?? "",
      nationality: formData.get("nationality") ?? "",
      emergencyContactName: formData.get("emergencyContactName") ?? "",
      emergencyContactPhone: formData.get("emergencyContactPhone") ?? "",
      emergencyContactRelation: formData.get("emergencyContactRelation") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid personal information.");
    }

    const current = await getPersonalProfile(employeeId);
    await db
      .insert(employeePersonalProfiles)
      .values({ employeeId, ...parsed.data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: employeePersonalProfiles.employeeId,
        set: { ...parsed.data, updatedAt: new Date() },
      });

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.personal_updated",
      entityType: "employee",
      entityId: employeeId,
      beforeData: current
        ? { city: current.city, country: current.country }
        : null,
      afterData: { city: parsed.data.city, country: parsed.data.country },
    });

    revalidateEmployee(employeeId);
    return ok({ id: employeeId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update personal information.",
    );
  }
}

export async function updateProfessionalProfileAction(
  employeeId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const parsed = professionalProfileSchema.safeParse({
      skills: formData.get("skills") ?? "",
      qualifications: formData.get("qualifications") ?? "",
      certifications: formData.get("certifications") ?? "",
      languages: formData.get("languages") ?? "",
      previousExperience: formData.get("previousExperience") ?? "",
      jobDescription: formData.get("jobDescription") ?? "",
      professionalInterests: formData.get("professionalInterests") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid professional information.");
    }

    const values = {
      skills: splitList(parsed.data.skills),
      qualifications: splitList(parsed.data.qualifications),
      certifications: splitList(parsed.data.certifications),
      languages: splitList(parsed.data.languages),
      previousExperience: parsed.data.previousExperience,
      jobDescription: parsed.data.jobDescription,
      professionalInterests: parsed.data.professionalInterests,
      updatedAt: new Date(),
    };

    await db
      .insert(employeeProfessionalProfiles)
      .values({ employeeId, ...values })
      .onConflictDoUpdate({
        target: employeeProfessionalProfiles.employeeId,
        set: values,
      });

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.professional_updated",
      entityType: "employee",
      entityId: employeeId,
      afterData: { skills: values.skills },
    });

    revalidateEmployee(employeeId);
    return ok({ id: employeeId });
  } catch (error) {
    return fail(
      error instanceof Error
        ? error.message
        : "Unable to update professional information.",
    );
  }
}

export async function updateFinancialProfileAction(
  employeeId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const { actor, viewerId } = await requireEmployeeViewer(employeeId);
    if (!canViewFinancialEmployeeFields(actor, employeeId, viewerId)) {
      return fail("You cannot edit financial information for this employee.");
    }
    if (viewerId !== employeeId) {
      await requirePermission("employees.view_financial");
    }

    const parsed = financialProfileSchema.safeParse({
      bankName: formData.get("bankName") ?? "",
      accountHolderName: formData.get("accountHolderName") ?? "",
      accountNumber: formData.get("accountNumber") ?? "",
      ifscCode: formData.get("ifscCode") ?? "",
      panNumber: formData.get("panNumber") ?? "",
      taxRegime: formData.get("taxRegime") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid financial information.");
    }

    const current = await getFinancialProfile(employeeId);
    await db
      .insert(employeeFinancialProfiles)
      .values({ employeeId, ...parsed.data, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: employeeFinancialProfiles.employeeId,
        set: { ...parsed.data, updatedAt: new Date() },
      });

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.financial_updated",
      entityType: "employee",
      entityId: employeeId,
      beforeData: current ? { bankName: current.bankName } : null,
      afterData: { bankName: parsed.data.bankName },
    });

    revalidateEmployee(employeeId);
    return ok({ id: employeeId });
  } catch (error) {
    return fail(
      error instanceof Error
        ? error.message
        : "Unable to update financial information.",
    );
  }
}

export async function requestProfileCorrectionAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return fail("You must be signed in to continue.");
    }
    const employee = await getEmployeeByUserId(actor.id);
    if (!employee) {
      return fail("No employee profile is linked to this account.");
    }

    const parsed = profileCorrectionSchema.safeParse({
      fieldName: formData.get("fieldName"),
      requestedValue: formData.get("requestedValue"),
      reason: formData.get("reason"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid correction request.");
    }

    const personal = await getPersonalProfile(employee.id);
    const currentValue =
      parsed.data.fieldName === "phone"
        ? employee.phone
        : parsed.data.fieldName === "firstName"
          ? employee.firstName
          : parsed.data.fieldName === "lastName"
            ? employee.lastName
            : parsed.data.fieldName === "personalEmail"
              ? personal?.personalEmail ?? null
              : parsed.data.fieldName === "dateOfBirth"
                ? personal?.dateOfBirth ?? null
                : personal?.addressLine1 ?? null;

    const [created] = await db
      .insert(profileCorrectionRequests)
      .values({
        employeeId: employee.id,
        fieldName: parsed.data.fieldName,
        currentValue,
        requestedValue: parsed.data.requestedValue,
        reason: parsed.data.reason,
      })
      .returning({ id: profileCorrectionRequests.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.correction_requested",
      entityType: "profile_correction",
      entityId: created.id,
      afterData: { fieldName: parsed.data.fieldName },
    });

    revalidateEmployee(employee.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to submit correction request.",
    );
  }
}

export async function reviewProfileCorrectionAction(
  requestId: string,
  decision: "APPROVED" | "REJECTED",
  reviewComment: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const [request] = await db
      .select()
      .from(profileCorrectionRequests)
      .where(eq(profileCorrectionRequests.id, requestId))
      .limit(1);
    if (!request) {
      return fail("Correction request not found.");
    }
    if (request.status !== "PENDING") {
      return fail("This correction request has already been reviewed.");
    }

    await db.transaction(async (tx) => {
      if (decision === "APPROVED") {
        if (request.fieldName === "phone") {
          await tx
            .update(employees)
            .set({ phone: request.requestedValue, updatedAt: new Date() })
            .where(eq(employees.id, request.employeeId));
        } else if (request.fieldName === "firstName" || request.fieldName === "lastName") {
          await tx
            .update(employees)
            .set({
              [request.fieldName]: request.requestedValue,
              updatedAt: new Date(),
            })
            .where(eq(employees.id, request.employeeId));
        } else {
          const personal = await getPersonalProfile(request.employeeId);
          const patch =
            request.fieldName === "personalEmail"
              ? { personalEmail: request.requestedValue }
              : request.fieldName === "dateOfBirth"
                ? { dateOfBirth: request.requestedValue }
                : { addressLine1: request.requestedValue };
          await tx
            .insert(employeePersonalProfiles)
            .values({
              employeeId: request.employeeId,
              ...patch,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: employeePersonalProfiles.employeeId,
              set: { ...patch, updatedAt: new Date() },
            });
          void personal;
        }
      }

      await tx
        .update(profileCorrectionRequests)
        .set({
          status: decision,
          reviewerId: actor.id,
          reviewedAt: new Date(),
          reviewComment: reviewComment.trim() || null,
          updatedAt: new Date(),
        })
        .where(eq(profileCorrectionRequests.id, requestId));
    });

    await writeAuditLog({
      actorId: actor.id,
      action:
        decision === "APPROVED"
          ? "employee.correction_approved"
          : "employee.correction_rejected",
      entityType: "profile_correction",
      entityId: requestId,
      afterData: { decision },
    });

    revalidateEmployee(request.employeeId);
    return ok({ id: requestId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to review correction request.",
    );
  }
}
