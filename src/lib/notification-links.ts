export function notificationCategory(type: string) {
  if (type.startsWith("issue") || type.startsWith("sprint") || type.startsWith("project")) {
    return "work";
  }
  if (type.startsWith("leave")) {
    return "system";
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
  if (input.entityType === "issue" && input.entityId && input.projectId) {
    return `/projects/${input.projectId}?issue=${input.entityId}`;
  }
  if (input.entityType === "project" && input.entityId) {
    return `/projects/${input.entityId}`;
  }
  if (input.entityType === "sprint" && input.projectId) {
    return `/projects/${input.projectId}/backlog`;
  }
  if (input.entityType === "leave") {
    return "/leave";
  }
  return "/notifications";
}

export function extractMentionTokens(body: string) {
  const matches = body.match(/@([A-Za-z0-9._%+-]+(?:@[A-Za-z0-9.-]+\.[A-Za-z]{2,})?)/g) ?? [];
  return [...new Set(matches.map((token) => token.slice(1).toLowerCase()))];
}
