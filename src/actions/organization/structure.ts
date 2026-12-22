"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  businessUnits,
  costCenters,
  jobGrades,
  jobLevels,
  legalEntities,
  offices,
  orgTeams,
} from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import {
  legalEntitySchema,
  namedCodeSchema,
  officeSchema,
  orgTeamSchema,
  rankedCodeSchema,
} from "@/lib/validators/organization-structure";

function revalidateOrg() {
  revalidatePath("/people/organization");
  revalidatePath("/people/employees");
  revalidatePath("/settings");
}

async function createNamed(
  table:
    | typeof legalEntities
    | typeof businessUnits
    | typeof costCenters
    | typeof jobGrades
    | typeof jobLevels,
  values: Record<string, unknown>,
) {
  const [created] = await db
    .insert(table)
    .values(values as never)
    .returning({ id: table.id });
  return created;
}

export async function createLegalEntityAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("organization.manage");
    const parsed = legalEntitySchema.safeParse({
      name: formData.get("name"),
      code: formData.get("code"),
      country: formData.get("country") || "IN",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid legal entity.");
    }
    const created = await createNamed(legalEntities, parsed.data);
    await writeAuditLog({
      actorId: actor.id,
      action: "organization.legal_entity_created",
      entityType: "legal_entity",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateOrg();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create legal entity.");
  }
}

export async function createOfficeAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("organization.manage");
    const parsed = officeSchema.safeParse({
      name: formData.get("name"),
      code: formData.get("code"),
      legalEntityId: formData.get("legalEntityId") ?? "",
      city: formData.get("city") ?? "",
      country: formData.get("country") ?? "",
      timezone: formData.get("timezone") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid office.");
    }
    const [created] = await db
      .insert(offices)
      .values(parsed.data)
      .returning({ id: offices.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "organization.office_created",
      entityType: "office",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateOrg();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create office.");
  }
}

export async function createBusinessUnitAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("organization.manage");
    const parsed = namedCodeSchema.safeParse({
      name: formData.get("name"),
      code: formData.get("code"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid business unit.");
    }
    const created = await createNamed(businessUnits, parsed.data);
    await writeAuditLog({
      actorId: actor.id,
      action: "organization.business_unit_created",
      entityType: "business_unit",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateOrg();
    return ok({ id: created.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to create business unit.",
    );
  }
}

export async function createCostCenterAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("organization.manage");
    const parsed = namedCodeSchema.safeParse({
      name: formData.get("name"),
      code: formData.get("code"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid cost center.");
    }
    const created = await createNamed(costCenters, parsed.data);
    await writeAuditLog({
      actorId: actor.id,
      action: "organization.cost_center_created",
      entityType: "cost_center",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateOrg();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create cost center.");
  }
}

export async function createJobGradeAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("organization.manage");
    const parsed = rankedCodeSchema.safeParse({
      name: formData.get("name"),
      code: formData.get("code"),
      rank: formData.get("rank") ?? 1,
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid job grade.");
    }
    const created = await createNamed(jobGrades, parsed.data);
    await writeAuditLog({
      actorId: actor.id,
      action: "organization.job_grade_created",
      entityType: "job_grade",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateOrg();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create job grade.");
  }
}

export async function createJobLevelAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("organization.manage");
    const parsed = rankedCodeSchema.safeParse({
      name: formData.get("name"),
      code: formData.get("code"),
      rank: formData.get("rank") ?? 1,
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid job level.");
    }
    const created = await createNamed(jobLevels, parsed.data);
    await writeAuditLog({
      actorId: actor.id,
      action: "organization.job_level_created",
      entityType: "job_level",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateOrg();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create job level.");
  }
}

export async function createOrgTeamAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("organization.manage");
    const parsed = orgTeamSchema.safeParse({
      name: formData.get("name"),
      departmentId: formData.get("departmentId") ?? "",
      leadEmployeeId: formData.get("leadEmployeeId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid team.");
    }
    const [created] = await db
      .insert(orgTeams)
      .values(parsed.data)
      .returning({ id: orgTeams.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "organization.team_created",
      entityType: "org_team",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateOrg();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create team.");
  }
}

export async function setOrgRecordActiveAction(
  kind:
    | "legal_entity"
    | "office"
    | "business_unit"
    | "cost_center"
    | "job_grade"
    | "job_level"
    | "org_team",
  id: string,
  isActive: boolean,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("organization.manage");
    const table =
      kind === "legal_entity"
        ? legalEntities
        : kind === "office"
          ? offices
          : kind === "business_unit"
            ? businessUnits
            : kind === "cost_center"
              ? costCenters
              : kind === "job_grade"
                ? jobGrades
                : kind === "job_level"
                  ? jobLevels
                  : orgTeams;

    await db
      .update(table)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(table.id, id));

    await writeAuditLog({
      actorId: actor.id,
      action: isActive ? "organization.activated" : "organization.deactivated",
      entityType: kind,
      entityId: id,
    });
    revalidateOrg();
    return ok({ id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update organization record.",
    );
  }
}
