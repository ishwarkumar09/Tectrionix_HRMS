"use server";

import { and, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import {
  departments,
  designations,
  employees,
  issues,
  projectMembers,
  projects,
} from "@/db/schema";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasAnyPermission, hasPermission } from "@/lib/permission-check";
import { isProjectAdmin } from "@/lib/project-access";
import { getCurrentUser } from "@/lib/session";

export type GlobalSearchHit = {
  id: string;
  type: "Employee" | "Department" | "Designation" | "Project" | "Issue";
  label: string;
  href: string;
};

export async function globalSearchAction(query: string): Promise<GlobalSearchHit[]> {
  const user = await getCurrentUser();
  const q = query.trim();
  if (!user || q.length < 2) {
    return [];
  }

  const pattern = `%${q}%`;
  const hits: GlobalSearchHit[] = [];

  if (
    hasAnyPermission(user, [
      "employees.read_all",
      "employees.read_team",
      "employees.manage",
    ])
  ) {
    const viewer = await getEmployeeByUserId(user.id);
    const links = await listManagerLinks();
    const visibleIds = visibleEmployeeIds(user, viewer?.id ?? null, links);
    if (!visibleIds || visibleIds.size > 0) {
      const conditions = [
        or(
          ilike(employees.firstName, pattern),
          ilike(employees.lastName, pattern),
          ilike(employees.employeeCode, pattern),
          ilike(employees.workEmail, pattern),
        )!,
      ];
      if (visibleIds) {
        conditions.push(inArray(employees.id, [...visibleIds]));
      }
      const rows = await db
        .select({
          id: employees.id,
          firstName: employees.firstName,
          lastName: employees.lastName,
          employeeCode: employees.employeeCode,
        })
        .from(employees)
        .where(and(...conditions))
        .limit(6);
      hits.push(
        ...rows.map((row) => ({
          id: row.id,
          type: "Employee" as const,
          label: `${employeeDisplayName(row)} · ${row.employeeCode}`,
          href: `/people/employees/${row.id}`,
        })),
      );
    }
  }

  if (
    hasAnyPermission(user, [
      "employees.read_all",
      "employees.manage",
      "organization.manage",
    ])
  ) {
    const departmentRows = await db
      .select({ id: departments.id, name: departments.name })
      .from(departments)
      .where(ilike(departments.name, pattern))
      .limit(4);
    hits.push(
      ...departmentRows.map((row) => ({
        id: row.id,
        type: "Department" as const,
        label: row.name,
        href: "/people/departments",
      })),
    );

    const designationRows = await db
      .select({ id: designations.id, name: designations.name })
      .from(designations)
      .where(ilike(designations.name, pattern))
      .limit(4);
    hits.push(
      ...designationRows.map((row) => ({
        id: row.id,
        type: "Designation" as const,
        label: row.name,
        href: "/people/designations",
      })),
    );
  }

  if (hasPermission(user, "projects.read")) {
    const accessibleProjectIds = isProjectAdmin(user)
      ? (
          await db
            .select({ id: projects.id })
            .from(projects)
            .where(isNull(projects.archivedAt))
        ).map((row) => row.id)
      : (
          await db
            .select({ id: projectMembers.projectId })
            .from(projectMembers)
            .where(eq(projectMembers.userId, user.id))
        ).map((row) => row.id);

    if (accessibleProjectIds.length > 0) {
      const projectRows = await db
        .select({ id: projects.id, name: projects.name, key: projects.key })
        .from(projects)
        .where(
          and(
            inArray(projects.id, accessibleProjectIds),
            isNull(projects.archivedAt),
            or(ilike(projects.name, pattern), ilike(projects.key, pattern)),
          ),
        )
        .limit(6);
      hits.push(
        ...projectRows.map((row) => ({
          id: row.id,
          type: "Project" as const,
          label: `${row.key} · ${row.name}`,
          href: `/projects/${row.id}`,
        })),
      );

      const issueRows = await db
        .select({
          id: issues.id,
          projectId: issues.projectId,
          issueKey: issues.issueKey,
          title: issues.title,
        })
        .from(issues)
        .where(
          and(
            inArray(issues.projectId, accessibleProjectIds),
            or(ilike(issues.issueKey, pattern), ilike(issues.title, pattern)),
          ),
        )
        .limit(8);
      hits.push(
        ...issueRows.map((row) => ({
          id: row.id,
          type: "Issue" as const,
          label: `${row.issueKey} · ${row.title}`,
          href: `/projects/${row.projectId}?issue=${row.id}`,
        })),
      );
    }
  }

  return hits;
}
