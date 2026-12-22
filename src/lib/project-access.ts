import { hasPermission } from "@/lib/permission-check";
import type { ProjectRole } from "@/lib/project-constants";
import {
  isProjectContributorRole,
  isProjectLeadRole,
  projectRoleHasCapability,
} from "@/lib/project-role-permissions";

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
  return hasPermission(user, "projects.update") && isProjectLeadRole(membershipRole);
}

export function canChangeProjectLifecycle(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  return canManageProject(user, membershipRole);
}

export function canManageProjectMembers(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  return canManageProject(user, membershipRole);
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
  return isProjectLeadRole(membershipRole) || isProjectContributorRole(membershipRole);
}

export function canUpdateIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
  issue: { assigneeId: string | null; reporterId: string },
) {
  if (!canViewProject(user, membershipRole)) {
    return false;
  }
  if (isProjectAdmin(user) || isProjectLeadRole(membershipRole)) {
    return hasPermission(user, "issues.update") || isProjectAdmin(user);
  }
  if (
    !membershipRole ||
    (!projectRoleHasCapability(membershipRole, "updateOwnIssue") &&
      !projectRoleHasCapability(membershipRole, "updateAnyIssue"))
  ) {
    return false;
  }
  if (!hasPermission(user, "issues.update")) {
    return false;
  }
  if (projectRoleHasCapability(membershipRole, "updateAnyIssue")) {
    return true;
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
    (isProjectLeadRole(membershipRole) || isProjectContributorRole(membershipRole))
  );
}

export function canDeleteIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (isProjectAdmin(user)) {
    return true;
  }
  if (hasPermission(user, "issues.delete")) {
    return membershipRole !== "VIEWER" && membershipRole !== "STAKEHOLDER";
  }
  return (
    isProjectLeadRole(membershipRole) ||
    projectRoleHasCapability(membershipRole, "deleteIssue")
  );
}

export function canCommentOnIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (!canViewProject(user, membershipRole)) {
    return false;
  }
  return (
    isProjectAdmin(user) ||
    isProjectLeadRole(membershipRole) ||
    projectRoleHasCapability(membershipRole, "comment")
  );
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
    (isProjectLeadRole(membershipRole) ||
      isProjectContributorRole(membershipRole) ||
      projectRoleHasCapability(membershipRole, "manageSprints"))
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
    (isProjectLeadRole(membershipRole) || isProjectContributorRole(membershipRole))
  );
}

export function canManageWorkflow(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  return canManageProject(user, membershipRole);
}

export function canManageLabels(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (!canViewProject(user, membershipRole)) {
    return false;
  }
  return (
    isProjectAdmin(user) ||
    canManageProject(user, membershipRole) ||
    (hasPermission(user, "issues.update") &&
      projectRoleHasCapability(membershipRole, "manageLabels"))
  );
}

export function canManageComponents(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  return canManageProject(user, membershipRole);
}

export function canManageIssueLinks(
  user: AccessUser,
  membershipRole: ProjectRole | null,
  issue: { assigneeId: string | null; reporterId: string },
) {
  return canUpdateIssue(user, membershipRole, issue);
}

export function canWatchIssue(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  return canViewProject(user, membershipRole);
}

export function canManageAutomation(
  user: AccessUser,
  membershipRole: ProjectRole | null,
) {
  if (!canViewProject(user, membershipRole)) {
    return false;
  }
  if (isProjectAdmin(user) || canManageProject(user, membershipRole)) {
    return true;
  }
  return projectRoleHasCapability(membershipRole, "manageAutomation");
}

export function canManageMeetings(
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
    isProjectLeadRole(membershipRole) ||
    isProjectContributorRole(membershipRole) ||
    projectRoleHasCapability(membershipRole, "manageMeetings")
  );
}
