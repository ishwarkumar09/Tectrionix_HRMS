export const REPORT_PAGE_SIZE = 25;

export const REPORT_METRIC_DEFINITIONS = {
  headcount:
    "Count of employee records grouped by department and employment status. Deactivated employees remain in history and are counted under their stored status.",
  dailyAttendance:
    "For a work date, counts attendance records by status. Present includes Present, Late, Half day, and Early leave. Absent is Absent. On leave is On leave.",
  monthlyAttendance:
    "Sums daily attendance records in the selected date range using organization-local work dates.",
  lateEarly:
    "Late arrival uses late minutes greater than zero. Early departure uses early-leave minutes greater than zero. Minutes come from the attendance record, not task timers.",
  leaveUsage:
    "Used leave is the stored used balance for the leave year. Remaining = opening + accrued + adjusted - used.",
  workload:
    "Open issues are issues whose workflow category is not Done. Overdue means the due date is before the organization-local today.",
  sprintVelocity:
    "Velocity is completed story points from completed sprints. Commitment is the story points captured at sprint start.",
  issueStatus:
    "Counts issues by workflow status name within the selected project scope.",
  blockedOverdue:
    "Blocked issues are marked blocked. Overdue issues have a due date before today and are not Done.",
  timeByDimension:
    "Task time sums completed time-entry minutes. Removed and running entries are excluded. Attendance duration is never used.",
  estimatedVsActual:
    "Estimated minutes come from the issue estimate. Actual minutes are completed task time on that issue.",
} as const;

export const REPORT_METRIC_LABELS: Record<keyof typeof REPORT_METRIC_DEFINITIONS, string> = {
  headcount: "Headcount",
  dailyAttendance: "Daily attendance",
  monthlyAttendance: "Monthly attendance",
  lateEarly: "Late and early",
  leaveUsage: "Leave usage",
  workload: "Workload",
  sprintVelocity: "Sprint velocity",
  issueStatus: "Issue status",
  blockedOverdue: "Blocked and overdue",
  timeByDimension: "Task time",
  estimatedVsActual: "Estimated vs actual",
};

export const REPORT_DEFINITION_BY_REPORT = {
  headcount: "headcount",
  attendance: "dailyAttendance",
  "monthly-attendance": "monthlyAttendance",
  "late-early": "lateEarly",
  leave: "leaveUsage",
  issues: "issueStatus",
  "blocked-overdue": "blockedOverdue",
  workload: "workload",
  velocity: "sprintVelocity",
  time: "timeByDimension",
  estimate: "estimatedVsActual",
} as const;

export function remainingLeave(balance: {
  openingBalance: number;
  accrued: number;
  adjusted: number;
  used: number;
}) {
  return balance.openingBalance + balance.accrued + balance.adjusted - balance.used;
}

export function isOpenIssue(statusCategory: string) {
  return statusCategory !== "DONE";
}

export function isOverdueIssue(dueDate: string | null, today: string, statusCategory: string) {
  return Boolean(dueDate && dueDate < today && isOpenIssue(statusCategory));
}

export function presentAttendanceCount(status: string) {
  return ["PRESENT", "LATE", "HALF_DAY", "EARLY_LEAVE"].includes(status);
}

export function paginateRows<T>(rows: T[], page: number, pageSize = REPORT_PAGE_SIZE) {
  const safePage = Math.max(1, page);
  const start = (safePage - 1) * pageSize;
  return {
    rows: rows.slice(start, start + pageSize),
    total: rows.length,
    page: safePage,
    pageSize,
    totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
  };
}

export function monthRange(workDate: string) {
  const [year, month] = workDate.split("-").map(Number);
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  const to = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { from, to };
}

export function summarizeDailyAttendance(
  rows: Array<{ status: string; lateByMinutes: number; earlyLeaveByMinutes: number }>,
) {
  return {
    records: rows.length,
    present: rows.filter((row) => presentAttendanceCount(row.status)).length,
    absent: rows.filter((row) => row.status === "ABSENT").length,
    onLeave: rows.filter((row) => row.status === "ON_LEAVE").length,
    late: rows.filter((row) => row.lateByMinutes > 0).length,
    early: rows.filter((row) => row.earlyLeaveByMinutes > 0).length,
  };
}

export function summarizeMonthlyAttendance(
  rows: Array<{
    employeeId: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    workDate: string;
    status: string;
    lateByMinutes: number;
    earlyLeaveByMinutes: number;
    totalWorkedMinutes: number;
  }>,
) {
  const grouped = new Map<
    string,
    {
      employeeId: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      month: string;
      present: number;
      absent: number;
      onLeave: number;
      late: number;
      early: number;
      workedMinutes: number;
    }
  >();

  for (const row of rows) {
    const month = row.workDate.slice(0, 7);
    const key = `${row.employeeId}:${month}`;
    const current = grouped.get(key) ?? {
      employeeId: row.employeeId,
      employeeCode: row.employeeCode,
      firstName: row.firstName,
      lastName: row.lastName,
      month,
      present: 0,
      absent: 0,
      onLeave: 0,
      late: 0,
      early: 0,
      workedMinutes: 0,
    };
    if (presentAttendanceCount(row.status)) current.present += 1;
    if (row.status === "ABSENT") current.absent += 1;
    if (row.status === "ON_LEAVE") current.onLeave += 1;
    if (row.lateByMinutes > 0) current.late += 1;
    if (row.earlyLeaveByMinutes > 0) current.early += 1;
    current.workedMinutes += row.totalWorkedMinutes;
    grouped.set(key, current);
  }

  return [...grouped.values()];
}

export function summarizeIssueStatus(
  rows: Array<{ statusName: string; statusCategory: string }>,
) {
  const grouped = new Map<string, { statusName: string; statusCategory: string; count: number }>();
  for (const row of rows) {
    const current = grouped.get(row.statusName) ?? {
      statusName: row.statusName,
      statusCategory: row.statusCategory,
      count: 0,
    };
    current.count += 1;
    grouped.set(row.statusName, current);
  }
  return [...grouped.values()];
}

export function summarizeWorkload(
  rows: Array<{ assigneeName: string | null; statusCategory: string; isBlocked: boolean }>,
) {
  const grouped = new Map<
    string,
    { assigneeName: string; open: number; blocked: number; done: number }
  >();
  for (const row of rows) {
    const assigneeName = row.assigneeName ?? "Unassigned";
    const current = grouped.get(assigneeName) ?? {
      assigneeName,
      open: 0,
      blocked: 0,
      done: 0,
    };
    if (isOpenIssue(row.statusCategory)) current.open += 1;
    else current.done += 1;
    if (row.isBlocked) current.blocked += 1;
    grouped.set(assigneeName, current);
  }
  return [...grouped.values()];
}

export function summarizeEstimatedVsActual(
  rows: Array<{
    issueId: string;
    issueKey: string;
    issueTitle: string;
    estimateMinutes: number | null;
    durationMinutes: number | null;
  }>,
) {
  const grouped = new Map<
    string,
    {
      issueId: string;
      issueKey: string;
      issueTitle: string;
      estimateMinutes: number;
      actualMinutes: number;
    }
  >();
  for (const row of rows) {
    const current = grouped.get(row.issueId) ?? {
      issueId: row.issueId,
      issueKey: row.issueKey,
      issueTitle: row.issueTitle,
      estimateMinutes: row.estimateMinutes ?? 0,
      actualMinutes: 0,
    };
    current.actualMinutes += row.durationMinutes ?? 0;
    grouped.set(row.issueId, current);
  }
  return [...grouped.values()];
}
