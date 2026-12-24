import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  employees,
  issues,
  projects,
  sprints,
  user,
  workflowStatuses,
} from "@/db/schema";
import type { WorkloadIssue } from "@/lib/workload";

export type WorkloadPerson = {
  userId: string;
  name: string;
  employeeCode: string | null;
  employmentType: string | null;
  employmentStatus: string | null;
};

export async function listWorkloadPeople(): Promise<WorkloadPerson[]> {
  const rows = await db
    .select({
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      employmentType: employees.employmentType,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .where(inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]))
    .orderBy(asc(employees.firstName), asc(employees.lastName));

  return rows.map((row) => ({
    userId: row.userId,
    name: `${row.firstName} ${row.lastName}`.trim(),
    employeeCode: row.employeeCode,
    employmentType: row.employmentType,
    employmentStatus: row.employmentStatus,
  }));
}

export async function getWorkloadPerson(userId: string): Promise<WorkloadPerson | null> {
  const [employee] = await db
    .select({
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      employmentType: employees.employmentType,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .where(eq(employees.userId, userId))
    .limit(1);

  if (employee) {
    return {
      userId: employee.userId,
      name: `${employee.firstName} ${employee.lastName}`.trim(),
      employeeCode: employee.employeeCode,
      employmentType: employee.employmentType,
      employmentStatus: employee.employmentStatus,
    };
  }

  const [account] = await db
    .select({
      id: user.id,
      name: user.name,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (!account) {
    return null;
  }

  return {
    userId: account.id,
    name: account.name,
    employeeCode: null,
    employmentType: null,
    employmentStatus: "ACTIVE",
  };
}

export async function listAssignedWorkloadIssues(
  assigneeIds?: string[],
): Promise<(WorkloadIssue & { assigneeId: string })[]> {
  if (assigneeIds && assigneeIds.length === 0) {
    return [];
  }

  const conditions = [isNull(projects.archivedAt), isNotNull(issues.assigneeId)];
  if (assigneeIds) {
    conditions.push(inArray(issues.assigneeId, assigneeIds));
  }

  const rows = await db
    .select({
      id: issues.id,
      assigneeId: issues.assigneeId,
      issueKey: issues.issueKey,
      title: issues.title,
      projectId: issues.projectId,
      projectName: projects.name,
      type: issues.type,
      priority: issues.priority,
      statusName: workflowStatuses.name,
      statusCategory: workflowStatuses.category,
      sprintId: issues.sprintId,
      sprintName: sprints.name,
      sprintStatus: sprints.status,
      startDate: issues.startDate,
      dueDate: issues.dueDate,
      remainingEstimateMinutes: issues.remainingEstimateMinutes,
      estimateMinutes: issues.estimateMinutes,
      storyPoints: issues.storyPoints,
      isBlocked: issues.isBlocked,
    })
    .from(issues)
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(sprints, eq(issues.sprintId, sprints.id))
    .where(and(...conditions))
    .orderBy(asc(issues.dueDate), asc(issues.issueKey));

  return rows.flatMap((row) =>
    row.assigneeId
      ? [
          {
            ...row,
            assigneeId: row.assigneeId,
          },
        ]
      : [],
  );
}

export async function listTeamWorkload() {
  const people = await listWorkloadPeople();
  const knownIds = new Set(people.map((person) => person.userId));
  const assigned = await listAssignedWorkloadIssues();
  const extraIds = [
    ...new Set(
      assigned
        .map((issue) => issue.assigneeId)
        .filter((userId) => !knownIds.has(userId)),
    ),
  ];
  const extras = (
    await Promise.all(extraIds.map((userId) => getWorkloadPerson(userId)))
  ).filter((person): person is WorkloadPerson => person !== null);
  const roster = [...people, ...extras].sort((left, right) =>
    left.name.localeCompare(right.name),
  );
  const issuesByUser = new Map<string, WorkloadIssue[]>();

  for (const issue of assigned) {
    const current = issuesByUser.get(issue.assigneeId) ?? [];
    current.push(issue);
    issuesByUser.set(issue.assigneeId, current);
  }

  return roster.map((person) => ({
    person,
    issues: issuesByUser.get(person.userId) ?? [],
  }));
}
