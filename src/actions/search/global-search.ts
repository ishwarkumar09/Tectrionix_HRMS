"use server";

import { and, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import {
  departments,
  designations,
  employees,
  expenseClaims,
  issueComments,
  issues,
  meetings,
  payrollPeriods,
  projectAttachments,
  projectMembers,
  projects,
  sprints,
  travelRequests,
  user as users,
} from "@/db/schema";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { searchHiringRecords } from "@/db/queries/hiring";
import { searchExperience } from "@/db/queries/experience";
import { searchTalent } from "@/db/queries/talent";
import { searchDeliveryRecords } from "@/db/queries/delivery";
import {
  searchAttendanceRecords,
  searchJobOpenings,
  searchLeaveRequests,
} from "@/db/queries/automation";
import { recordSearchAction } from "@/actions/automation/operations";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasAnyPermission, hasPermission } from "@/lib/permission-check";
import { isProjectAdmin } from "@/lib/project-access";
import { getCurrentUser } from "@/lib/session";
import { canAccessObjective } from "@/lib/talent-access";

export type GlobalSearchHit = {
  id: string;
  type:
    | "Employee"
    | "Department"
    | "Designation"
    | "Project"
    | "Issue"
    | "Sprint"
    | "Comment"
    | "Meeting"
    | "Member"
    | "Release"
    | "Milestone"
    | "Risk"
    | "Test case"
    | "Candidate"
    | "Requisition"
    | "Payroll"
    | "Expense"
    | "Travel"
    | "Cycle"
    | "Course"
    | "Goal"
    | "Announcement"
    | "Article"
    | "Ticket"
    | "Document"
    | "Leave"
    | "Attendance"
    | "Job opening";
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

  if (hasAnyPermission(user, ["hiring.read", "hiring.manage"])) {
    const hiring = await searchHiringRecords(pattern);
    hits.push(
      ...hiring.candidateRows.map((row) => ({
        id: row.id,
        type: "Candidate" as const,
        label: `${row.firstName} ${row.lastName} · ${row.email}`,
        href: `/hiring/candidates/${row.id}`,
      })),
      ...hiring.requisitionRows.map((row) => ({
        id: row.id,
        type: "Requisition" as const,
        label: row.title,
        href: `/hiring/requisitions/${row.id}`,
      })),
    );
  }

  if (hasAnyPermission(user, ["payroll.read", "payroll.manage"])) {
    const periodRows = await db
      .select({
        id: payrollPeriods.id,
        year: payrollPeriods.year,
        month: payrollPeriods.month,
        status: payrollPeriods.status,
      })
      .from(payrollPeriods)
      .limit(24);
    hits.push(
      ...periodRows
        .filter((row) =>
          `${row.year}-${String(row.month).padStart(2, "0")} ${row.status}`
            .toLowerCase()
            .includes(q.toLowerCase()),
        )
        .slice(0, 4)
        .map((row) => ({
          id: row.id,
          type: "Payroll" as const,
          label: `${row.year}-${String(row.month).padStart(2, "0")} · ${row.status}`,
          href: `/payroll/periods/${row.id}`,
        })),
    );
  }

  if (hasAnyPermission(user, ["expenses.manage", "expenses.approve", "expenses.read_self"])) {
    const viewer = await getEmployeeByUserId(user.id);
    const expenseRows = await db
      .select({
        id: expenseClaims.id,
        title: expenseClaims.title,
        employeeId: expenseClaims.employeeId,
      })
      .from(expenseClaims)
      .where(ilike(expenseClaims.title, pattern))
      .limit(8);
    const links = hasPermission(user, "expenses.manage")
      ? []
      : await listManagerLinks();
    const visibleIds = hasPermission(user, "expenses.manage")
      ? null
      : hasPermission(user, "expenses.approve")
        ? visibleEmployeeIds(user, viewer?.id ?? null, links)
        : viewer
          ? new Set([viewer.id])
          : new Set<string>();
    hits.push(
      ...expenseRows
        .filter((row) => !visibleIds || visibleIds.has(row.employeeId))
        .slice(0, 4)
        .map((row) => ({
          id: row.id,
          type: "Expense" as const,
          label: row.title,
          href: hasPermission(user, "expenses.approve") || hasPermission(user, "expenses.manage")
            ? "/payroll/expenses"
            : "/payroll/my-expenses",
        })),
    );

    const travelRows = await db
      .select({
        id: travelRequests.id,
        destination: travelRequests.destination,
        employeeId: travelRequests.employeeId,
      })
      .from(travelRequests)
      .where(ilike(travelRequests.destination, pattern))
      .limit(8);
    hits.push(
      ...travelRows
        .filter((row) => !visibleIds || visibleIds.has(row.employeeId))
        .slice(0, 4)
        .map((row) => ({
          id: row.id,
          type: "Travel" as const,
          label: row.destination,
          href: hasPermission(user, "expenses.approve") || hasPermission(user, "expenses.manage")
            ? "/payroll/travel"
            : "/payroll/my-travel",
        })),
    );
  }

  if (
    hasAnyPermission(user, [
      "performance.read_self",
      "performance.manage",
      "goals.read_self",
      "goals.manage",
      "learning.read_self",
      "learning.manage",
    ])
  ) {
    const talent = await searchTalent(q);
    if (hasAnyPermission(user, ["performance.manage", "performance.review"])) {
      hits.push(
        ...talent.cycles.map((row) => ({
          id: row.id,
          type: "Cycle" as const,
          label: row.name,
          href: `/talent/cycles/${row.id}`,
        })),
      );
    }
    hits.push(
      ...talent.courses.map((row) => ({
        id: row.id,
        type: "Course" as const,
        label: row.title,
        href: `/talent/courses/${row.id}`,
      })),
    );
    const visibleGoals = [];
    for (const row of talent.objectives) {
      if (await canAccessObjective(user, row)) {
        visibleGoals.push(row);
      }
    }
    hits.push(
      ...visibleGoals.slice(0, 5).map((row) => ({
        id: row.id,
        type: "Goal" as const,
        label: row.title,
        href: `/talent/goals/${row.id}`,
      })),
    );
  }

  if (
    hasAnyPermission(user, [
      "announcements.read",
      "knowledge.read",
      "helpdesk.read_self",
      "helpdesk.manage",
      "documents.company_read",
      "documents.company_manage",
    ])
  ) {
    const experience = await searchExperience(q);
    if (hasPermission(user, "announcements.read")) {
      hits.push(
        ...experience.announcements.map((row) => ({
          id: row.id,
          type: "Announcement" as const,
          label: row.title,
          href: "/experience/announcements",
        })),
      );
    }
    if (hasPermission(user, "knowledge.read")) {
      hits.push(
        ...experience.articles.map((row) => ({
          id: row.id,
          type: "Article" as const,
          label: row.title,
          href: `/helpdesk/knowledge/${row.id}`,
        })),
      );
    }
    const viewer = await getEmployeeByUserId(user.id);
    hits.push(
      ...experience.tickets
        .filter((row) => {
          if (row.isConfidential && !hasPermission(user, "helpdesk.confidential")) {
            return row.employeeId === viewer?.id;
          }
          if (hasPermission(user, "helpdesk.manage") || hasPermission(user, "helpdesk.confidential")) {
            return true;
          }
          return row.employeeId === viewer?.id;
        })
        .slice(0, 5)
        .map((row) => ({
          id: row.id,
          type: "Ticket" as const,
          label: `${row.ticketNumber} · ${row.subject}`,
          href: `/helpdesk/tickets/${row.id}`,
        })),
    );
    if (hasAnyPermission(user, ["documents.company_read", "documents.company_manage"])) {
      hits.push(
        ...experience.documents
          .filter(
            (row) =>
              hasPermission(user, "documents.company_manage") || row.visibility === "ORGANIZATION",
          )
          .map((row) => ({
            id: row.id,
            type: "Document" as const,
            label: row.title,
            href: `/documents/company/${row.id}`,
          })),
      );
    }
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

      const meetingRows = await db
        .select({
          id: meetings.id,
          projectId: meetings.projectId,
          title: meetings.title,
        })
        .from(meetings)
        .where(and(inArray(meetings.projectId, accessibleProjectIds), ilike(meetings.title, pattern)))
        .limit(6);
      hits.push(
        ...meetingRows.map((row) => ({
          id: row.id,
          type: "Meeting" as const,
          label: row.title,
          href: `/projects/${row.projectId}/meetings/${row.id}`,
        })),
      );

      const sprintRows = await db
        .select({
          id: sprints.id,
          projectId: sprints.projectId,
          name: sprints.name,
        })
        .from(sprints)
        .where(and(inArray(sprints.projectId, accessibleProjectIds), ilike(sprints.name, pattern)))
        .limit(6);
      hits.push(
        ...sprintRows.map((row) => ({
          id: row.id,
          type: "Sprint" as const,
          label: row.name,
          href: `/projects/${row.projectId}/planning`,
        })),
      );

      const commentRows = await db
        .select({
          id: issueComments.id,
          body: issueComments.body,
          issueId: issues.id,
          projectId: issues.projectId,
          issueKey: issues.issueKey,
        })
        .from(issueComments)
        .innerJoin(issues, eq(issueComments.issueId, issues.id))
        .where(
          and(
            inArray(issues.projectId, accessibleProjectIds),
            isNull(issueComments.deletedAt),
            ilike(issueComments.body, pattern),
          ),
        )
        .limit(6);
      hits.push(
        ...commentRows.map((row) => ({
          id: row.id,
          type: "Comment" as const,
          label: `${row.issueKey} · ${row.body.slice(0, 80)}`,
          href: `/projects/${row.projectId}?issue=${row.issueId}`,
        })),
      );

      const documentRows = await db
        .select({
          id: projectAttachments.id,
          projectId: projectAttachments.projectId,
          fileName: projectAttachments.fileName,
        })
        .from(projectAttachments)
        .where(
          and(
            inArray(projectAttachments.projectId, accessibleProjectIds),
            ilike(projectAttachments.fileName, pattern),
          ),
        )
        .limit(6);
      hits.push(
        ...documentRows.map((row) => ({
          id: row.id,
          type: "Document" as const,
          label: row.fileName,
          href: `/projects/${row.projectId}/documents`,
        })),
      );

      const memberRows = await db
        .select({
          userId: projectMembers.userId,
          projectId: projectMembers.projectId,
          name: users.name,
        })
        .from(projectMembers)
        .innerJoin(users, eq(projectMembers.userId, users.id))
        .where(and(inArray(projectMembers.projectId, accessibleProjectIds), ilike(users.name, pattern)))
        .limit(6);
      hits.push(
        ...memberRows.map((row) => ({
          id: `${row.projectId}-${row.userId}`,
          type: "Member" as const,
          label: row.name,
          href: `/projects/${row.projectId}?tab=members`,
        })),
      );

      const delivery = await searchDeliveryRecords(accessibleProjectIds, pattern);
      hits.push(
        ...delivery.releases.map((row) => ({
          id: row.id,
          type: "Release" as const,
          label: `${row.version} · ${row.name}`,
          href: `/projects/${row.projectId}/releases/${row.id}`,
        })),
        ...delivery.milestones.map((row) => ({
          id: row.id,
          type: "Milestone" as const,
          label: row.name,
          href: `/projects/${row.projectId}/delivery`,
        })),
        ...delivery.risks.map((row) => ({
          id: row.id,
          type: "Risk" as const,
          label: row.title,
          href: `/projects/${row.projectId}/delivery`,
        })),
        ...delivery.testCases.map((row) => ({
          id: row.id,
          type: "Test case" as const,
          label: `${row.caseKey} · ${row.title}`,
          href: `/projects/${row.projectId}/qa`,
        })),
      );
    }
  }

  if (hasAnyPermission(user, ["leave.read_self", "leave.read_team", "leave.read_all"])) {
    const viewer = await getEmployeeByUserId(user.id);
    const links = await listManagerLinks();
    const visible = visibleLeaveEmployeeIds(user, viewer?.id ?? null, links);
    const leaveRows = await searchLeaveRequests(pattern, visible ? [...visible] : null);
    hits.push(
      ...leaveRows.map((row) => ({
        id: row.id,
        type: "Leave" as const,
        label: `${row.firstName} ${row.lastName} · ${row.startDate} · ${row.status}`,
        href: row.employeeId === viewer?.id ? "/leave/my-requests" : "/leave/team-requests",
      })),
    );
  }

  if (hasAnyPermission(user, ["attendance.read_self", "attendance.read_team", "attendance.read_all"])) {
    const viewer = await getEmployeeByUserId(user.id);
    const links = await listManagerLinks();
    const visible = visibleAttendanceEmployeeIds(user, viewer?.id ?? null, links);
    const attendanceRows = await searchAttendanceRecords(pattern, visible ? [...visible] : null);
    hits.push(
      ...attendanceRows.map((row) => ({
        id: row.id,
        type: "Attendance" as const,
        label: `${row.firstName} ${row.lastName} · ${row.workDate} · ${row.status}`,
        href: "/attendance/my-attendance",
      })),
    );
  }

  if (hasAnyPermission(user, ["hiring.read", "hiring.manage"])) {
    const openings = await searchJobOpenings(pattern);
    hits.push(
      ...openings.map((row) => ({
        id: row.id,
        type: "Job opening" as const,
        label: `${row.title} · ${row.status}`,
        href: "/hiring/postings",
      })),
    );
  }

  try {
    await recordSearchAction(q);
  } catch {
    // Search still returns authorized hits if history cannot be stored.
  }

  return hits;
}
