import { and, desc, eq, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  approvalRequests,
  approvalSteps,
  assistantActionLogs,
  assistantMessages,
  assistantThreads,
  attendanceRecords,
  courseEnrollments,
  courses,
  departments,
  employeePersonalProfiles,
  employees,
  exitRequests,
  helpdeskTickets,
  importJobs,
  integrationConnections,
  integrationSyncLogs,
  jobPostings,
  jobRequisitions,
  leaveRequests,
  leaveTypes,
  notificationPreferences,
  payslips,
  performanceReviews,
  reportRuns,
  savedReports,
  scheduledReports,
  searchHistory,
  surveyResponses,
  surveys,
  webhookEndpoints,
  workflowRunSteps,
  workflowRuns,
  workflows,
  workflowVersions,
} from "@/db/schema";
import { employeeDisplayName } from "@/lib/hrms-constants";

export async function listWorkflows() {
  return db.select().from(workflows).orderBy(desc(workflows.updatedAt));
}

export async function getWorkflow(id: string) {
  const [row] = await db.select().from(workflows).where(eq(workflows.id, id)).limit(1);
  return row ?? null;
}

export async function getWorkflowVersion(workflowId: string, version: number) {
  const [row] = await db
    .select()
    .from(workflowVersions)
    .where(and(eq(workflowVersions.workflowId, workflowId), eq(workflowVersions.version, version)))
    .limit(1);
  return row ?? null;
}

export async function listWorkflowRuns(workflowId?: string) {
  const query = db
    .select({
      id: workflowRuns.id,
      workflowId: workflowRuns.workflowId,
      workflowName: workflows.name,
      trigger: workflowRuns.trigger,
      status: workflowRuns.status,
      dryRun: workflowRuns.dryRun,
      attempt: workflowRuns.attempt,
      error: workflowRuns.error,
      createdAt: workflowRuns.createdAt,
      finishedAt: workflowRuns.finishedAt,
    })
    .from(workflowRuns)
    .innerJoin(workflows, eq(workflowRuns.workflowId, workflows.id))
    .orderBy(desc(workflowRuns.createdAt))
    .limit(50);
  if (workflowId) {
    return db
      .select({
        id: workflowRuns.id,
        workflowId: workflowRuns.workflowId,
        workflowName: workflows.name,
        trigger: workflowRuns.trigger,
        status: workflowRuns.status,
        dryRun: workflowRuns.dryRun,
        attempt: workflowRuns.attempt,
        error: workflowRuns.error,
        createdAt: workflowRuns.createdAt,
        finishedAt: workflowRuns.finishedAt,
      })
      .from(workflowRuns)
      .innerJoin(workflows, eq(workflowRuns.workflowId, workflows.id))
      .where(eq(workflowRuns.workflowId, workflowId))
      .orderBy(desc(workflowRuns.createdAt))
      .limit(50);
  }
  return query;
}

export async function listWorkflowRunSteps(runId: string) {
  return db
    .select()
    .from(workflowRunSteps)
    .where(eq(workflowRunSteps.runId, runId))
    .orderBy(workflowRunSteps.stepIndex);
}

export async function listApprovalRequests(input: {
  employeeId?: string | null;
  userId: string;
  manage: boolean;
}) {
  const rows = await db
    .select({
      id: approvalRequests.id,
      title: approvalRequests.title,
      status: approvalRequests.status,
      currentLevel: approvalRequests.currentLevel,
      entityType: approvalRequests.entityType,
      entityId: approvalRequests.entityId,
      requestedByUserId: approvalRequests.requestedByUserId,
      createdAt: approvalRequests.createdAt,
    })
    .from(approvalRequests)
    .orderBy(desc(approvalRequests.createdAt))
    .limit(80);
  if (input.manage) {
    return rows;
  }
  const assigned = input.employeeId
    ? await db
        .select({ requestId: approvalSteps.requestId })
        .from(approvalSteps)
        .where(eq(approvalSteps.approverEmployeeId, input.employeeId))
    : [];
  const assignedIds = new Set(assigned.map((row) => row.requestId));
  return rows.filter(
    (row) => row.requestedByUserId === input.userId || assignedIds.has(row.id),
  );
}

export async function getApprovalRequest(id: string) {
  const [row] = await db
    .select()
    .from(approvalRequests)
    .where(eq(approvalRequests.id, id))
    .limit(1);
  if (!row) {
    return null;
  }
  const steps = await db
    .select()
    .from(approvalSteps)
    .where(eq(approvalSteps.requestId, id))
    .orderBy(approvalSteps.level);
  return { ...row, steps };
}

export async function listNotificationPreferences(userId: string) {
  return db
    .select()
    .from(notificationPreferences)
    .where(eq(notificationPreferences.userId, userId));
}

export async function listSavedReports(userId: string, manageAll: boolean) {
  if (manageAll) {
    return db.select().from(savedReports).orderBy(desc(savedReports.updatedAt));
  }
  return db
    .select()
    .from(savedReports)
    .where(or(eq(savedReports.ownerUserId, userId), eq(savedReports.shared, true)))
    .orderBy(desc(savedReports.updatedAt));
}

export async function getSavedReport(id: string) {
  const [row] = await db.select().from(savedReports).where(eq(savedReports.id, id)).limit(1);
  return row ?? null;
}

export async function listScheduledReports() {
  return db
    .select({
      id: scheduledReports.id,
      savedReportId: scheduledReports.savedReportId,
      reportName: savedReports.name,
      cadence: scheduledReports.cadence,
      format: scheduledReports.format,
      status: scheduledReports.status,
      nextRunAt: scheduledReports.nextRunAt,
      lastRunAt: scheduledReports.lastRunAt,
    })
    .from(scheduledReports)
    .innerJoin(savedReports, eq(scheduledReports.savedReportId, savedReports.id))
    .orderBy(desc(scheduledReports.nextRunAt));
}

export async function listReportRuns() {
  return db.select().from(reportRuns).orderBy(desc(reportRuns.createdAt)).limit(40);
}

export async function listAssistantThreads(userId: string) {
  return db
    .select()
    .from(assistantThreads)
    .where(eq(assistantThreads.userId, userId))
    .orderBy(desc(assistantThreads.updatedAt));
}

export async function getAssistantThread(id: string, userId: string) {
  const [thread] = await db
    .select()
    .from(assistantThreads)
    .where(and(eq(assistantThreads.id, id), eq(assistantThreads.userId, userId)))
    .limit(1);
  if (!thread) {
    return null;
  }
  const messages = await db
    .select()
    .from(assistantMessages)
    .where(eq(assistantMessages.threadId, id))
    .orderBy(assistantMessages.createdAt);
  const actions = await db
    .select()
    .from(assistantActionLogs)
    .where(eq(assistantActionLogs.threadId, id))
    .orderBy(desc(assistantActionLogs.createdAt));
  return { ...thread, messages, actions };
}

export async function listIntegrations() {
  return db.select().from(integrationConnections).orderBy(integrationConnections.name);
}

export async function listIntegrationLogs(connectionId: string) {
  return db
    .select()
    .from(integrationSyncLogs)
    .where(eq(integrationSyncLogs.connectionId, connectionId))
    .orderBy(desc(integrationSyncLogs.createdAt))
    .limit(20);
}

export async function listWebhooks() {
  return db
    .select({
      id: webhookEndpoints.id,
      name: webhookEndpoints.name,
      url: webhookEndpoints.url,
      events: webhookEndpoints.events,
      isActive: webhookEndpoints.isActive,
      createdAt: webhookEndpoints.createdAt,
    })
    .from(webhookEndpoints)
    .orderBy(webhookEndpoints.name);
}

export async function listImportJobs() {
  return db.select().from(importJobs).orderBy(desc(importJobs.createdAt)).limit(30);
}

export async function listRecentSearches(userId: string) {
  return db
    .select()
    .from(searchHistory)
    .where(eq(searchHistory.userId, userId))
    .orderBy(desc(searchHistory.createdAt))
    .limit(8);
}

export async function searchLeaveRequests(pattern: string, employeeIds: string[] | null) {
  const conditions = [
    or(
      ilike(leaveRequests.reason, pattern),
      ilike(leaveRequests.status, pattern),
      ilike(employees.firstName, pattern),
      ilike(employees.lastName, pattern),
    )!,
  ];
  if (employeeIds) {
    if (employeeIds.length === 0) {
      return [];
    }
    conditions.push(inArray(leaveRequests.employeeId, employeeIds));
  }
  return db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      startDate: leaveRequests.startDate,
      status: leaveRequests.status,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .where(and(...conditions))
    .limit(6);
}

export async function searchAttendanceRecords(pattern: string, employeeIds: string[] | null) {
  const conditions = [
    or(
      ilike(attendanceRecords.status, pattern),
      ilike(employees.firstName, pattern),
      ilike(employees.lastName, pattern),
      sql`${attendanceRecords.workDate}::text ilike ${pattern}`,
    )!,
  ];
  if (employeeIds) {
    if (employeeIds.length === 0) {
      return [];
    }
    conditions.push(inArray(attendanceRecords.employeeId, employeeIds));
  }
  return db
    .select({
      id: attendanceRecords.id,
      workDate: attendanceRecords.workDate,
      status: attendanceRecords.status,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(attendanceRecords)
    .innerJoin(employees, eq(attendanceRecords.employeeId, employees.id))
    .where(and(...conditions))
    .limit(6);
}

export async function searchJobOpenings(pattern: string) {
  return db
    .select({ id: jobPostings.id, title: jobPostings.title, status: jobPostings.status })
    .from(jobPostings)
    .where(ilike(jobPostings.title, pattern))
    .limit(6);
}

export async function loadExecutiveMetrics(input: {
  employeeIds: string[] | null;
  includePayroll: boolean;
  includeGender: boolean;
}) {
  const employeeFilter = input.employeeIds
    ? input.employeeIds.length > 0
      ? inArray(employees.id, input.employeeIds)
      : sql`false`
    : undefined;
  const employeeRows = await db
    .select({
      id: employees.id,
      status: employees.employmentStatus,
      departmentId: employees.departmentId,
      joiningDate: employees.joiningDate,
    })
    .from(employees)
    .where(employeeFilter);
  const ids = employeeRows.map((row) => row.id);
  const yearStart = `${new Date().getUTCFullYear()}-01-01`;
  const total = employeeRows.length;
  const active = employeeRows.filter((row) => row.status === "ACTIVE").length;
  const newHires = employeeRows.filter((row) => row.joiningDate >= yearStart).length;
  const exits = ids.length
    ? (
        await db
          .select({ id: exitRequests.id })
          .from(exitRequests)
          .where(inArray(exitRequests.employeeId, ids))
      ).length
    : 0;
  const departmentRows = await db.select({ id: departments.id, name: departments.name }).from(departments);
  const departmentMap = new Map(departmentRows.map((row) => [row.id, row.name]));
  const departmentDistribution = Object.entries(
    employeeRows.reduce<Record<string, number>>((acc, row) => {
      const name = row.departmentId ? departmentMap.get(row.departmentId) ?? "Unassigned" : "Unassigned";
      acc[name] = (acc[name] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([name, count]) => ({ name, count }));

  const attendance = ids.length
    ? await db
        .select({ status: attendanceRecords.status })
        .from(attendanceRecords)
        .where(inArray(attendanceRecords.employeeId, ids))
    : [];
  const present = attendance.filter((row) => row.status === "PRESENT" || row.status === "LATE").length;
  const absent = attendance.filter((row) => row.status === "ABSENT").length;
  const attendanceRate = attendance.length ? Math.round((present / attendance.length) * 100) : 0;
  const absenteeism = attendance.length ? Math.round((absent / attendance.length) * 100) : 0;

  const leaveRows = ids.length
    ? await db
        .select({ duration: leaveRequests.duration, status: leaveRequests.status })
        .from(leaveRequests)
        .where(inArray(leaveRequests.employeeId, ids))
    : [];
  const approvedLeave = leaveRows
    .filter((row) => row.status === "APPROVED")
    .reduce((sum, row) => sum + Number(row.duration), 0);

  let payrollCost: string | null = null;
  if (input.includePayroll && ids.length) {
    const slips = await db
      .select({ netAmount: payslips.netAmount })
      .from(payslips)
      .where(inArray(payslips.employeeId, ids));
    const totalPaise = slips.reduce((sum, row) => {
      const [rupees, fraction = ""] = String(row.netAmount).split(".");
      return sum + Number(rupees) * 100 + Number((fraction + "00").slice(0, 2));
    }, 0);
    payrollCost = `${Math.floor(totalPaise / 100)}.${String(totalPaise % 100).padStart(2, "0")}`;
  }

  let genderDistribution: Array<{ name: string; count: number }> | null = null;
  if (input.includeGender && ids.length) {
    const profiles = await db
      .select({ gender: employeePersonalProfiles.gender })
      .from(employeePersonalProfiles)
      .where(inArray(employeePersonalProfiles.employeeId, ids));
    const counts = profiles.reduce<Record<string, number>>((acc, row) => {
      const key = row.gender?.trim() || "Unspecified";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});
    const groups = Object.entries(counts).map(([name, count]) => ({ name, count }));
    genderDistribution = groups.every((group) => group.count >= 3) ? groups : null;
  }

  const openPositions = (
    await db.select({ id: jobRequisitions.id, status: jobRequisitions.status }).from(jobRequisitions)
  ).filter((row) => row.status === "APPROVED" || row.status === "PENDING").length;
  const pipeline = (await db.select({ id: jobPostings.id }).from(jobPostings)).length;
  const reviews = ids.length
    ? await db
        .select({ status: performanceReviews.status })
        .from(performanceReviews)
        .where(inArray(performanceReviews.employeeId, ids))
    : [];
  const reviewCompletion = reviews.length
    ? Math.round((reviews.filter((row) => row.status === "COMPLETED" || row.status === "FINALIZED").length / reviews.length) * 100)
    : 0;
  const enrollments = ids.length
    ? await db
        .select({ status: courseEnrollments.status })
        .from(courseEnrollments)
        .where(inArray(courseEnrollments.employeeId, ids))
    : [];
  const trainingCompletion = enrollments.length
    ? Math.round((enrollments.filter((row) => row.status === "COMPLETED").length / enrollments.length) * 100)
    : 0;
  const surveyCount = (await db.select({ id: surveyResponses.id }).from(surveyResponses)).length;
  const publishedSurveys = (await db.select({ id: surveys.id, status: surveys.status }).from(surveys)).filter(
    (row) => row.status === "PUBLISHED" || row.status === "CLOSED",
  ).length;

  const tenureDays = employeeRows
    .filter((row) => row.status === "ACTIVE")
    .map((row) => {
      const start = new Date(`${row.joiningDate}T00:00:00Z`).getTime();
      return Math.max(0, Math.round((Date.now() - start) / 86_400_000));
    });
  const averageTenureDays = tenureDays.length
    ? Math.round(tenureDays.reduce((sum, value) => sum + value, 0) / tenureDays.length)
    : 0;

  return {
    total,
    active,
    newHires,
    exits,
    headcountGrowth: newHires - exits,
    attendanceRate,
    absenteeism,
    leaveUtilization: approvedLeave,
    payrollCost,
    departmentDistribution,
    genderDistribution,
    averageTenureDays,
    openPositions,
    pipeline,
    reviewCompletion,
    trainingCompletion,
    engagementResponses: surveyCount,
    publishedSurveys,
    attrition: total ? Math.round((exits / total) * 100) : 0,
  };
}

export async function loadReportRows(
  source: string,
  employeeIds: string[] | null,
  viewer?: { userId: string; isAdmin: boolean } | null,
) {
  if (source === "employees") {
    const rows = await db
      .select({
        employeeCode: employees.employeeCode,
        firstName: employees.firstName,
        lastName: employees.lastName,
        department: departments.name,
        status: employees.employmentStatus,
        joiningDate: employees.joiningDate,
        id: employees.id,
      })
      .from(employees)
      .leftJoin(departments, eq(employees.departmentId, departments.id));
    return rows
      .filter((row) => !employeeIds || employeeIds.includes(row.id))
      .map((row) => ({
        employeeCode: row.employeeCode,
        firstName: row.firstName,
        lastName: row.lastName,
        department: row.department ?? "",
        status: row.status,
        joiningDate: row.joiningDate,
      }));
  }
  if (source === "leave_requests") {
    const rows = await db
      .select({
        employeeId: leaveRequests.employeeId,
        firstName: employees.firstName,
        lastName: employees.lastName,
        leaveType: leaveTypes.name,
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        duration: leaveRequests.duration,
        status: leaveRequests.status,
      })
      .from(leaveRequests)
      .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
      .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id));
    return rows
      .filter((row) => !employeeIds || employeeIds.includes(row.employeeId))
      .map((row) => ({
        employee: employeeDisplayName(row),
        leaveType: row.leaveType,
        startDate: row.startDate,
        endDate: row.endDate,
        duration: String(row.duration),
        status: row.status,
      }));
  }
  if (source === "attendance_records") {
    const rows = await db
      .select({
        employeeId: attendanceRecords.employeeId,
        firstName: employees.firstName,
        lastName: employees.lastName,
        workDate: attendanceRecords.workDate,
        status: attendanceRecords.status,
        workedMinutes: attendanceRecords.totalWorkedMinutes,
      })
      .from(attendanceRecords)
      .innerJoin(employees, eq(attendanceRecords.employeeId, employees.id));
    return rows
      .filter((row) => !employeeIds || employeeIds.includes(row.employeeId))
      .map((row) => ({
        employee: employeeDisplayName(row),
        workDate: row.workDate,
        status: row.status,
        workedMinutes: String(row.workedMinutes),
      }));
  }
  if (source === "helpdesk_tickets") {
    const rows = await db
      .select({
        employeeId: helpdeskTickets.employeeId,
        ticketNumber: helpdeskTickets.ticketNumber,
        subject: helpdeskTickets.subject,
        status: helpdeskTickets.status,
        priority: helpdeskTickets.priority,
        firstName: employees.firstName,
        lastName: employees.lastName,
        isConfidential: helpdeskTickets.isConfidential,
      })
      .from(helpdeskTickets)
      .innerJoin(employees, eq(helpdeskTickets.employeeId, employees.id));
    return rows
      .filter((row) => !employeeIds || employeeIds.includes(row.employeeId))
      .filter((row) => !row.isConfidential)
      .map((row) => ({
        ticketNumber: row.ticketNumber,
        subject: row.subject,
        status: row.status,
        priority: row.priority,
        employee: employeeDisplayName(row),
      }));
  }
  if (source === "project_issues" || source === "project_sprints" || source === "project_time_entries") {
    if (!viewer) {
      return [];
    }
    const { listAccessibleProjectIds, listReportIssues, listReportSprints, listReportTimeEntries } =
      await import("@/db/queries/project-analytics");
    const projectIds = await listAccessibleProjectIds(viewer.userId, viewer.isAdmin);
    if (source === "project_issues") {
      const rows = await listReportIssues(projectIds);
      return rows.map((row) => ({
        projectKey: row.projectKey,
        issueKey: row.issueKey,
        title: row.title,
        type: row.type,
        priority: row.priority,
        status: row.status,
        assignee: row.assignee ?? "",
        sprint: row.sprint ?? "",
        storyPoints: row.storyPoints == null ? "" : String(row.storyPoints),
        dueDate: row.dueDate ?? "",
      }));
    }
    if (source === "project_sprints") {
      const rows = await listReportSprints(projectIds);
      return rows.map((row) => ({
        projectKey: row.projectKey,
        name: row.name,
        status: row.status,
        startDate: row.startDate ?? "",
        endDate: row.endDate ?? "",
        committedPoints: row.committedPoints == null ? "" : String(row.committedPoints),
        completedPoints: row.completedPoints == null ? "" : String(row.completedPoints),
      }));
    }
    const rows = await listReportTimeEntries(projectIds);
    return rows.map((row) => ({
      projectKey: row.projectKey,
      issueKey: row.issueKey,
      employee: `${row.firstName} ${row.lastName}`.trim(),
      workDate: row.startedAt.toISOString().slice(0, 10),
      minutes: row.minutes == null ? "" : String(row.minutes),
      billable: row.billable ? "Yes" : "No",
      status: row.status,
    }));
  }
  const rows = await db
    .select({
      employeeId: courseEnrollments.employeeId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      course: courses.title,
      progress: courseEnrollments.progress,
      status: courseEnrollments.status,
    })
    .from(courseEnrollments)
    .innerJoin(employees, eq(courseEnrollments.employeeId, employees.id))
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id));
  return rows
    .filter((row) => !employeeIds || employeeIds.includes(row.employeeId))
    .map((row) => ({
      employee: employeeDisplayName(row),
      course: row.course,
      progress: String(row.progress),
      status: row.status,
    }));
}

export async function dueScheduledReports(now = new Date()) {
  return db
    .select()
    .from(scheduledReports)
    .where(and(eq(scheduledReports.status, "ACTIVE"), lte(scheduledReports.nextRunAt, now)));
}

export async function pendingDelayedRuns() {
  return db.select().from(workflowRuns).where(eq(workflowRuns.status, "PENDING"));
}
