import { and, asc, count, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { employees, orgTeamMembers, orgTeams } from "@/db/schema";
import type { TeamLink, TeamMemberRole } from "@/lib/team-hierarchy";

const leadEmployee = alias(employees, "lead_employee");
const parentTeam = alias(orgTeams, "parent_team");

export async function listTeams(includeInactive = false) {
  const rows = await db
    .select({
      id: orgTeams.id,
      name: orgTeams.name,
      description: orgTeams.description,
      parentTeamId: orgTeams.parentTeamId,
      parentTeamName: parentTeam.name,
      leadEmployeeId: orgTeams.leadEmployeeId,
      leadFirstName: leadEmployee.firstName,
      leadLastName: leadEmployee.lastName,
      isActive: orgTeams.isActive,
    })
    .from(orgTeams)
    .leftJoin(parentTeam, eq(orgTeams.parentTeamId, parentTeam.id))
    .leftJoin(leadEmployee, eq(orgTeams.leadEmployeeId, leadEmployee.id))
    .where(includeInactive ? undefined : eq(orgTeams.isActive, true))
    .orderBy(asc(orgTeams.name));

  const counts = await db
    .select({
      teamId: orgTeamMembers.teamId,
      memberCount: count(),
    })
    .from(orgTeamMembers)
    .groupBy(orgTeamMembers.teamId);
  const countByTeam = new Map(counts.map((row) => [row.teamId, row.memberCount]));

  return rows.map((row) => ({
    ...row,
    leadName:
      row.leadFirstName && row.leadLastName
        ? `${row.leadFirstName} ${row.leadLastName}`.trim()
        : null,
    memberCount: countByTeam.get(row.id) ?? 0,
  }));
}

export async function getTeamById(id: string) {
  const [row] = await db.select().from(orgTeams).where(eq(orgTeams.id, id)).limit(1);
  return row ?? null;
}

export async function listTeamLinks(): Promise<TeamLink[]> {
  return db
    .select({
      id: orgTeams.id,
      parentTeamId: orgTeams.parentTeamId,
    })
    .from(orgTeams);
}

export async function listTeamMembers(teamId: string) {
  return db
    .select({
      teamId: orgTeamMembers.teamId,
      employeeId: orgTeamMembers.employeeId,
      role: orgTeamMembers.role,
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      managerId: employees.managerId,
    })
    .from(orgTeamMembers)
    .innerJoin(employees, eq(orgTeamMembers.employeeId, employees.id))
    .where(eq(orgTeamMembers.teamId, teamId))
    .orderBy(asc(employees.firstName), asc(employees.lastName));
}

export async function listMemberDirectory(options?: { includeInactive?: boolean }) {
  const manager = alias(employees, "manager");
  const people = await db
    .select({
      id: employees.id,
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      workEmail: employees.workEmail,
      managerId: employees.managerId,
      employmentStatus: employees.employmentStatus,
      managerFirstName: manager.firstName,
      managerLastName: manager.lastName,
    })
    .from(employees)
    .leftJoin(manager, eq(employees.managerId, manager.id))
    .where(
      options?.includeInactive
        ? undefined
        : inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]),
    )
    .orderBy(asc(employees.firstName), asc(employees.lastName));

  const memberships = await db
    .select({
      employeeId: orgTeamMembers.employeeId,
      teamId: orgTeams.id,
      teamName: orgTeams.name,
      role: orgTeamMembers.role,
    })
    .from(orgTeamMembers)
    .innerJoin(orgTeams, eq(orgTeamMembers.teamId, orgTeams.id))
    .where(eq(orgTeams.isActive, true));

  const teamsByEmployee = new Map<string, { id: string; name: string; role: string }[]>();
  for (const membership of memberships) {
    const current = teamsByEmployee.get(membership.employeeId) ?? [];
    current.push({
      id: membership.teamId,
      name: membership.teamName,
      role: membership.role,
    });
    teamsByEmployee.set(membership.employeeId, current);
  }

  return people.map((person) => ({
    ...person,
    name: `${person.firstName} ${person.lastName}`.trim(),
    managerName:
      person.managerFirstName && person.managerLastName
        ? `${person.managerFirstName} ${person.managerLastName}`.trim()
        : null,
    teams: teamsByEmployee.get(person.id) ?? [],
  }));
}

export async function listActiveEmployeesForTeams() {
  return db
    .select({
      id: employees.id,
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(employees)
    .where(inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]))
    .orderBy(asc(employees.firstName), asc(employees.lastName));
}

export async function countActiveChildTeams(teamId: string) {
  const [row] = await db
    .select({ total: count() })
    .from(orgTeams)
    .where(and(eq(orgTeams.parentTeamId, teamId), eq(orgTeams.isActive, true)));
  return row?.total ?? 0;
}

export function asTeamMemberRole(role: string): TeamMemberRole {
  return role === "LEAD" ? "LEAD" : "MEMBER";
}
