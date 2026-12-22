export const WORKFLOW_STATUSES = ["DRAFT", "ACTIVE", "INACTIVE"] as const;
export const WORKFLOW_RUN_STATUSES = [
  "PENDING",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "SKIPPED",
  "DRY_RUN",
] as const;
export const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
export const REPORT_SOURCES = [
  "employees",
  "leave_requests",
  "attendance_records",
  "helpdesk_tickets",
  "course_enrollments",
] as const;
export const REPORT_FORMATS = ["CSV", "XLS", "PDF"] as const;
export const SCHEDULE_CADENCES = ["DAILY", "WEEKLY", "MONTHLY"] as const;
export const NOTIFICATION_CATEGORIES = [
  "leave",
  "attendance",
  "helpdesk",
  "talent",
  "payroll",
  "workflow",
  "system",
] as const;
export const IMPORT_KINDS = ["departments"] as const;
export const INTEGRATION_STATUSES = [
  "NOT_CONFIGURED",
  "CONFIGURED",
  "ERROR",
] as const;

export const WORKFLOW_TRIGGERS = [
  { key: "employee.created", label: "Employee created" },
  { key: "leave.submitted", label: "Leave submitted" },
  { key: "leave.approved", label: "Leave approved" },
  { key: "attendance.correction_submitted", label: "Attendance correction submitted" },
  { key: "ticket.created", label: "HR ticket created" },
  { key: "document.expiring", label: "Document expiring" },
  { key: "birthday.approaching", label: "Birthday approaching" },
  { key: "anniversary.approaching", label: "Work anniversary approaching" },
  { key: "resignation.submitted", label: "Resignation submitted" },
  { key: "manual.test", label: "Manual test" },
] as const;

export const WORKFLOW_ACTIONS = [
  { key: "notify.send", label: "Send notification" },
  { key: "reminder.create", label: "Create reminder" },
  { key: "approval.assign", label: "Assign approver" },
  { key: "webhook.trigger", label: "Trigger webhook" },
  { key: "email.send", label: "Send email" },
] as const;

export const REPORT_SOURCE_FIELDS: Record<(typeof REPORT_SOURCES)[number], string[]> = {
  employees: ["employeeCode", "firstName", "lastName", "department", "status", "joiningDate"],
  leave_requests: ["employee", "leaveType", "startDate", "endDate", "duration", "status"],
  attendance_records: ["employee", "workDate", "status", "workedMinutes"],
  helpdesk_tickets: ["ticketNumber", "subject", "status", "priority", "employee"],
  course_enrollments: ["employee", "course", "progress", "status"],
};

export const DEFAULT_INTEGRATIONS = [
  { provider: "email", name: "Email" },
  { provider: "calendar", name: "Calendar" },
  { provider: "slack", name: "Slack" },
  { provider: "esignature", name: "E-signature" },
  { provider: "storage", name: "External storage" },
  { provider: "webhook", name: "Outbound webhooks" },
  { provider: "biometric", name: "Biometric devices" },
] as const;

export const PRIVACY_GROUP_MIN = 3;

export type WorkflowDefinition = {
  conditions: Array<{ field: string; op: "eq" | "neq" | "contains"; value: string }>;
  actions: Array<{ key: string; params: Record<string, string> }>;
  approvalLevels: number;
  delayHours: number;
};

export function automationStatusLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function isRegisteredTrigger(value: string) {
  return WORKFLOW_TRIGGERS.some((item) => item.key === value);
}

export function isRegisteredAction(value: string) {
  return WORKFLOW_ACTIONS.some((item) => item.key === value);
}

export function parseWorkflowDefinition(value: unknown): WorkflowDefinition {
  const input = (value ?? {}) as Partial<WorkflowDefinition>;
  const conditions = Array.isArray(input.conditions) ? input.conditions : [];
  const actions = Array.isArray(input.actions) ? input.actions : [];
  return {
    conditions: conditions
      .filter((item) => item && typeof item.field === "string")
      .map((item) => ({
        field: item.field,
        op: item.op === "neq" || item.op === "contains" ? item.op : "eq",
        value: String(item.value ?? ""),
      })),
    actions: actions
      .filter((item) => item && isRegisteredAction(item.key))
      .map((item) => ({
        key: item.key,
        params: item.params && typeof item.params === "object" ? item.params : {},
      })),
    approvalLevels: Number.isFinite(input.approvalLevels)
      ? Math.max(0, Math.min(5, Number(input.approvalLevels)))
      : 0,
    delayHours: Number.isFinite(input.delayHours)
      ? Math.max(0, Math.min(168, Number(input.delayHours)))
      : 0,
  };
}

export function matchesConditions(
  payload: Record<string, string>,
  conditions: WorkflowDefinition["conditions"],
) {
  return conditions.every((condition) => {
    const actual = payload[condition.field] ?? "";
    if (condition.op === "neq") {
      return actual !== condition.value;
    }
    if (condition.op === "contains") {
      return actual.toLowerCase().includes(condition.value.toLowerCase());
    }
    return actual === condition.value;
  });
}

export function nextScheduleAt(cadence: string, from = new Date()) {
  const next = new Date(from);
  if (cadence === "WEEKLY") {
    next.setUTCDate(next.getUTCDate() + 7);
  } else if (cadence === "MONTHLY") {
    next.setUTCMonth(next.getUTCMonth() + 1);
  } else {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next;
}

export function assistantProviderStatus() {
  const configured = Boolean(process.env.AI_PROVIDER_API_KEY);
  return {
    configured,
    message: configured
      ? "An external AI provider is configured. Sensitive employee data is still filtered by permission before any request."
      : "No external AI provider is configured. The assistant answers from authorized local records only.",
  };
}

export function emailChannelStatus() {
  return {
    configured: Boolean(process.env.SMTP_URL),
    message: process.env.SMTP_URL
      ? "Email delivery is configured."
      : "Email delivery is not configured. In-app notifications remain available.",
  };
}

export function pushChannelStatus() {
  return {
    configured: false,
    message: "Push notification delivery is not configured. In-app notifications remain available.",
  };
}
