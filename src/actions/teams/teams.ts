"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { employees, orgTeamMembers, orgTeams } from "@/db/schema";
import { getEmployeeRecord } from "@/db/queries/employees";
import {
  countActiveChildTeams,
  getTeamById,
  listTeamLinks,
} from "@/db/queries/teams";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import { wouldCreateTeamCycle } from "@/lib/team-hierarchy";
import {
  memberReportingSchema,
  teamMemberSchema,
  teamUpdateSchema,
  teamWriteSchema,
} from "@/lib/validators/teams";
import { assertManagerAssignment } from "@/services/employees/create";

function revalidateTeams(teamId?: string) {
  revalidatePath("/teams");
  revalidatePath("/members");
  if (teamId) {
    revalidatePath(`/teams/${teamId}`);
  }
}

async function assertParentTeam(teamId: string | null, parentTeamId: string | null) {
  if (!parentTeamId) {
    return null;
  }
  const parent = await getTeamById(parentTeamId);
  if (!parent || !parent.isActive) {
    return "Choose an active parent team.";
  }
  if (teamId && wouldCreateTeamCycle(teamId, parentTeamId, await listTeamLinks())) {
    return "That parent team would create a hierarchy cycle.";
  }
  return null;
}

async function assertLeadEmployee(leadEmployeeId: string | null) {
  if (!leadEmployeeId) {
    return null;
  }
  const lead = await getEmployeeRecord(leadEmployeeId);
  if (!lead) {
    return "Choose a valid team lead.";
  }
  return null;
}

async function syncLeadMembership(teamId: string, leadEmployeeId: string | null) {
  if (!leadEmployeeId) {
    return;
  }
  await db
    .insert(orgTeamMembers)
    .values({ teamId, employeeId: leadEmployeeId, role: "LEAD" })
    .onConflictDoUpdate({
      target: [orgTeamMembers.teamId, orgTeamMembers.employeeId],
      set: { role: "LEAD" },
    });
}

export async function createTeamAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const parsed = teamWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      parentTeamId: formData.get("parentTeamId") ?? "",
      leadEmployeeId: formData.get("leadEmployeeId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid team.");
    }

    const parentError = await assertParentTeam(null, parsed.data.parentTeamId);
    if (parentError) {
      return fail(parentError);
    }
    const leadError = await assertLeadEmployee(parsed.data.leadEmployeeId);
    if (leadError) {
      return fail(leadError);
    }

    const [created] = await db
      .insert(orgTeams)
      .values({
        name: parsed.data.name,
        description: parsed.data.description,
        parentTeamId: parsed.data.parentTeamId,
        leadEmployeeId: parsed.data.leadEmployeeId,
      })
      .returning({ id: orgTeams.id });

    await syncLeadMembership(created.id, parsed.data.leadEmployeeId);
    await writeAuditLog({
      actorId: actor.id,
      action: "team.created",
      entityType: "team",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateTeams(created.id);
    return ok({ id: created.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create team.";
    return fail(message.includes("org_teams_name_uidx") ? "A team with that name already exists." : message);
  }
}

export async function updateTeamAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const parsed = teamUpdateSchema.safeParse({
      teamId: formData.get("teamId"),
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      parentTeamId: formData.get("parentTeamId") ?? "",
      leadEmployeeId: formData.get("leadEmployeeId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid team.");
    }

    const team = await getTeamById(parsed.data.teamId);
    if (!team) {
      return fail("Team not found.");
    }
    const parentError = await assertParentTeam(team.id, parsed.data.parentTeamId);
    if (parentError) {
      return fail(parentError);
    }
    const leadError = await assertLeadEmployee(parsed.data.leadEmployeeId);
    if (leadError) {
      return fail(leadError);
    }

    await db
      .update(orgTeams)
      .set({
        name: parsed.data.name,
        description: parsed.data.description,
        parentTeamId: parsed.data.parentTeamId,
        leadEmployeeId: parsed.data.leadEmployeeId,
        updatedAt: new Date(),
      })
      .where(eq(orgTeams.id, team.id));
    await syncLeadMembership(team.id, parsed.data.leadEmployeeId);
    await writeAuditLog({
      actorId: actor.id,
      action: "team.updated",
      entityType: "team",
      entityId: team.id,
      beforeData: {
        name: team.name,
        parentTeamId: team.parentTeamId,
        leadEmployeeId: team.leadEmployeeId,
      },
      afterData: parsed.data,
    });
    revalidateTeams(team.id);
    return ok({ id: team.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update team.";
    return fail(message.includes("org_teams_name_uidx") ? "A team with that name already exists." : message);
  }
}

export async function archiveTeamAction(teamId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const team = await getTeamById(teamId);
    if (!team) {
      return fail("Team not found.");
    }
    if ((await countActiveChildTeams(teamId)) > 0) {
      return fail("Move or archive child teams first.");
    }
    await db
      .update(orgTeams)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(orgTeams.id, teamId));
    await writeAuditLog({
      actorId: actor.id,
      action: "team.archived",
      entityType: "team",
      entityId: teamId,
    });
    revalidateTeams(teamId);
    return ok({ id: teamId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to archive team.");
  }
}

export async function upsertTeamMemberAction(
  formData: FormData,
): Promise<ActionResult<{ employeeId: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const parsed = teamMemberSchema.safeParse({
      teamId: formData.get("teamId"),
      employeeId: formData.get("employeeId"),
      role: formData.get("role") || "MEMBER",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid team member.");
    }
    const team = await getTeamById(parsed.data.teamId);
    if (!team || !team.isActive) {
      return fail("Team not found.");
    }
    const employee = await getEmployeeRecord(parsed.data.employeeId);
    if (!employee) {
      return fail("Choose a valid member.");
    }

    await db
      .insert(orgTeamMembers)
      .values(parsed.data)
      .onConflictDoUpdate({
        target: [orgTeamMembers.teamId, orgTeamMembers.employeeId],
        set: { role: parsed.data.role },
      });

    if (parsed.data.role === "LEAD") {
      await db
        .update(orgTeams)
        .set({ leadEmployeeId: parsed.data.employeeId, updatedAt: new Date() })
        .where(eq(orgTeams.id, team.id));
    } else if (team.leadEmployeeId === parsed.data.employeeId) {
      await db
        .update(orgTeams)
        .set({ leadEmployeeId: null, updatedAt: new Date() })
        .where(eq(orgTeams.id, team.id));
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "team.member_upserted",
      entityType: "team",
      entityId: team.id,
      afterData: parsed.data,
    });
    revalidateTeams(team.id);
    return ok({ employeeId: parsed.data.employeeId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save team member.");
  }
}

export async function removeTeamMemberAction(
  teamId: string,
  employeeId: string,
): Promise<ActionResult<{ employeeId: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const team = await getTeamById(teamId);
    if (!team) {
      return fail("Team not found.");
    }
    await db
      .delete(orgTeamMembers)
      .where(
        and(eq(orgTeamMembers.teamId, teamId), eq(orgTeamMembers.employeeId, employeeId)),
      );
    if (team.leadEmployeeId === employeeId) {
      await db
        .update(orgTeams)
        .set({ leadEmployeeId: null, updatedAt: new Date() })
        .where(eq(orgTeams.id, teamId));
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "team.member_removed",
      entityType: "team",
      entityId: teamId,
      afterData: { employeeId },
    });
    revalidateTeams(teamId);
    return ok({ employeeId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to remove team member.");
  }
}

export async function updateMemberReportingAction(
  formData: FormData,
): Promise<ActionResult<{ employeeId: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const parsed = memberReportingSchema.safeParse({
      employeeId: formData.get("employeeId"),
      managerId: formData.get("managerId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid reporting line.");
    }
    const employee = await getEmployeeRecord(parsed.data.employeeId);
    if (!employee) {
      return fail("Member not found.");
    }
    const managerError = await assertManagerAssignment(
      employee.id,
      parsed.data.managerId,
    );
    if (managerError) {
      return fail(managerError);
    }

    await db
      .update(employees)
      .set({ managerId: parsed.data.managerId, updatedAt: new Date() })
      .where(eq(employees.id, employee.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "member.reporting_updated",
      entityType: "employee",
      entityId: employee.id,
      beforeData: { managerId: employee.managerId },
      afterData: { managerId: parsed.data.managerId },
    });
    revalidateTeams();
    return ok({ employeeId: employee.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update reporting line.");
  }
}
