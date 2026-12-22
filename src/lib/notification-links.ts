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
  if (input.entityType === "issue" && input.entityId && input.projectId) {
    return `/projects/${input.projectId}?issue=${input.entityId}`;
  }
  if (input.entityType === "sprint" && input.projectId) {
    return `/projects/${input.projectId}/backlog`;
  }
  return "/notifications";
}

export function extractMentionTokens(body: string) {
  const matches = body.match(/@([A-Za-z0-9._%+-]+(?:@[A-Za-z0-9.-]+\.[A-Za-z]{2,})?)/g) ?? [];
  return [...new Set(matches.map((token) => token.slice(1).toLowerCase()))];
}
