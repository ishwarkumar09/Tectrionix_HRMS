import { hasPermission } from "@/lib/permission-check";
import type { ProjectRole } from "@/lib/project-constants";

type AccessUser = {
  id: string;
  permissions: readonly string[];
  roles: readonly string[];
};

export function isProjectAdmin(user: AccessUser) {
  return user.roles.includes("SUPER_ADMIN") || user.roles.includes("ADMIN");
}

export function canViewProject(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (!hasPermission(user, "projects.read") && !hasPermission(user, "issues.read")) {
    return false;
  }
  return isProjectAdmin(user) || membershipRole !== null;
}

export function canCreateProject(user: AccessUser) {
  return hasPermission(user, "projects.create") || isProjectAdmin(user);
}

export function canManageProject(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (isProjectAdmin(user) || hasPermission(user, "projects.delete")) {
    return true;
  }
  return hasPermission(user, "projects.update") && membershipRole === "LEAD";
}

export function canCreateIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (!hasPermission(user, "issues.create") && !isProjectAdmin(user)) {
    return false;
  }
  if (isProjectAdmin(user)) {
    return true;
  }
  return membershipRole === "LEAD" || membershipRole === "MEMBER";
}

export function canUpdateIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
  issue: { assigneeId: string | null; reporterId: string },
) {
  if (!canViewProject(user, membershipRole)) {
    return false;
  }
  if (isProjectAdmin(user) || membershipRole === "LEAD") {
    return hasPermission(user, "issues.update") || isProjectAdmin(user);
  }
  if (membershipRole === "VIEWER" || !hasPermission(user, "issues.update")) {
    return false;
  }
  return issue.assigneeId === user.id || issue.reporterId === user.id;
}

export function canAssignIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (isProjectAdmin(user)) {
    return true;
  }
  return (
    hasPermission(user, "issues.assign") &&
    (membershipRole === "LEAD" || membershipRole === "MEMBER")
  );
}

export function canDeleteIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (isProjectAdmin(user) || hasPermission(user, "issues.delete")) {
    return membershipRole !== "VIEWER" || isProjectAdmin(user);
  }
  return membershipRole === "LEAD";
}

export function canCommentOnIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (!canViewProject(user, membershipRole)) {
    return false;
  }
  return isProjectAdmin(user) || membershipRole === "LEAD" || membershipRole === "MEMBER";
}

export function canManageSprints(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (!canViewProject(user, membershipRole)) {
    return false;
  }
  if (isProjectAdmin(user) || canManageProject(user, membershipRole)) {
    return true;
  }
  return (
    hasPermission(user, "sprints.manage") &&
    (membershipRole === "LEAD" || membershipRole === "MEMBER")
  );
}

export function canMoveBoardIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
  issue: { assigneeId: string | null; reporterId: string },
) {
  return canUpdateIssue(user, membershipRole, issue);
}

export function canMoveSprintIssues(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (!canViewProject(user, membershipRole)) {
    return false;
  }
  if (canManageSprints(user, membershipRole)) {
    return true;
  }
  return (
    hasPermission(user, "issues.update") &&
    (membershipRole === "LEAD" || membershipRole === "MEMBER")
  );
}
