export const SYSTEM_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "HR",
  "MANAGER",
  "TEAM_LEAD",
  "EMPLOYEE",
  "VIEWER",
] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const PERMISSIONS = [
  "users.read",
  "users.create",
  "users.update",
  "users.deactivate",
  "employees.read_all",
  "employees.manage",
  "projects.create",
  "projects.read",
  "projects.update",
  "projects.delete",
  "issues.create",
  "issues.read",
  "issues.update",
  "issues.delete",
  "issues.assign",
  "sprints.manage",
  "settings.manage",
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number];

const ALL_PERMISSIONS: PermissionKey[] = [...PERMISSIONS];

export const ROLE_PERMISSIONS: Record<SystemRole, PermissionKey[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS,
  ADMIN: ALL_PERMISSIONS,
  HR: [
    "users.read",
    "users.create",
    "users.update",
    "employees.read_all",
    "employees.manage",
    "projects.read",
    "issues.read",
  ],
  MANAGER: [
    "projects.read",
    "projects.update",
    "issues.create",
    "issues.read",
    "issues.update",
    "issues.assign",
    "sprints.manage",
  ],
  TEAM_LEAD: [
    "projects.read",
    "projects.update",
    "issues.create",
    "issues.read",
    "issues.update",
    "issues.assign",
    "sprints.manage",
  ],
  EMPLOYEE: [
    "projects.read",
    "issues.create",
    "issues.read",
    "issues.update",
  ],
  VIEWER: [
    "projects.read",
    "issues.read",
  ],
};

export const ROLE_LABELS: Record<SystemRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  HR: "HR",
  MANAGER: "Manager",
  TEAM_LEAD: "Team Lead",
  EMPLOYEE: "Employee",
  VIEWER: "Viewer",
};
