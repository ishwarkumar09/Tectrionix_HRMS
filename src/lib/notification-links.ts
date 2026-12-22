export function notificationCategory(type: string) {
  if (type.startsWith("leave")) return "leave";
  if (type.startsWith("attendance")) return "attendance";
  if (type.startsWith("helpdesk")) return "helpdesk";
  if (type.startsWith("talent") || type.startsWith("performance") || type.startsWith("course")) {
    return "talent";
  }
  if (type.startsWith("payroll") || type.startsWith("expense")) return "payroll";
  if (
    type.startsWith("workflow") ||
    type.startsWith("approval") ||
    type.startsWith("notify") ||
    type.startsWith("reminder")
  ) {
    return "workflow";
  }
  return "system";
}

export function notificationDedupeKey(
  type: string,
  entityId: string | null | undefined,
  extra?: string,
) {
  return [type, entityId ?? "none", extra].filter(Boolean).join(":");
}

export function notificationHref(input: {
  type: string;
  entityType: string | null;
  entityId: string | null;
  projectId?: string | null;
}) {
  if (input.entityType === "leave_request") {
    return input.type === "leave.submitted" ||
      input.type === "leave.cancelled" ||
      input.type === "leave.approval_reminder"
      ? "/leave/team-requests"
      : "/leave/my-requests";
  }
  if (input.entityType === "attendance_correction_request") {
    return "/attendance/corrections";
  }
  if (input.entityType === "attendance_record") {
    return "/attendance/my-attendance";
  }
  if (input.entityType === "interview") {
    return "/hiring/interviews";
  }
  if (input.entityType === "onboarding_case") {
    return "/people/my-onboarding";
  }
  if (input.entityType === "exit_request") {
    return "/people/exits";
  }
  if (input.entityType === "performance_review" && input.entityId) {
    return `/talent/reviews/${input.entityId}`;
  }
  if (input.entityType === "objective" && input.entityId) {
    return `/talent/goals/${input.entityId}`;
  }
  if (input.entityType === "course_enrollment") {
    return "/talent/my-learning";
  }
  if (input.entityType === "recognition") {
    return "/experience/recognition";
  }
  if (input.entityType === "helpdesk_ticket" && input.entityId) {
    return `/helpdesk/tickets/${input.entityId}`;
  }
  if (input.entityType === "generated_document" && input.entityId) {
    return `/documents/generated/${input.entityId}`;
  }
  if (input.entityType === "announcement") {
    return "/experience/announcements";
  }
  if (input.entityType === "approval_request") {
    return "/automation/approvals";
  }
  if (input.entityType === "workflow_run" || input.entityType === "workflow") {
    return "/automation/workflows";
  }
  if (input.entityType === "issue" && input.entityId && input.projectId) {
    return `/projects/${input.projectId}?issue=${input.entityId}`;
  }
  if (input.entityType === "project" && input.entityId) {
    return `/projects/${input.entityId}/chat`;
  }
  if (input.entityType === "sprint" && input.projectId) {
    return `/projects/${input.projectId}/backlog`;
  }
  if (input.entityType === "meeting" && input.entityId && input.projectId) {
    return `/projects/${input.projectId}/meetings/${input.entityId}`;
  }
  return "/notifications";
}

export function extractMentionTokens(body: string) {
  const matches = body.match(/@([A-Za-z0-9._%+-]+(?:@[A-Za-z0-9.-]+\.[A-Za-z]{2,})?)/g) ?? [];
  return [...new Set(matches.map((token) => token.slice(1).toLowerCase()))];
}
