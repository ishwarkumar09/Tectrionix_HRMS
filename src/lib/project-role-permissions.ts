import type { ProjectRole } from "@/lib/project-constants";

export const PROJECT_CAPABILITIES = [
  "view",
  "manage",
  "manageMembers",
  "changeLifecycle",
  "createIssue",
  "updateAnyIssue",
  "updateOwnIssue",
  "assignIssue",
  "deleteIssue",
  "comment",
  "manageSprints",
  "moveSprintIssues",
  "manageWorkflow",
  "manageLabels",
  "manageComponents",
  "manageLinks",
  "watch",
  "manageMeetings",
  "manageAutomation",
] as const;

export type ProjectCapability = (typeof PROJECT_CAPABILITIES)[number];

const ALL_CAPABILITIES: ProjectCapability[] = [...PROJECT_CAPABILITIES];

const CONTRIBUTOR_CAPABILITIES: ProjectCapability[] = [
  "view",
  "createIssue",
  "updateOwnIssue",
  "assignIssue",
  "comment",
  "moveSprintIssues",
  "manageLabels",
  "manageLinks",
  "watch",
  "manageMeetings",
];

const VIEW_CAPABILITIES: ProjectCapability[] = ["view", "watch"];

export const PROJECT_ROLE_MATRIX: Record<ProjectRole, readonly ProjectCapability[]> = {
  LEAD: ALL_CAPABILITIES,
  PROJECT_ADMIN: ALL_CAPABILITIES,
  PROJECT_MANAGER: ALL_CAPABILITIES,
  PRODUCT_OWNER: [
    ...CONTRIBUTOR_CAPABILITIES,
    "updateAnyIssue",
    "manageSprints",
    "deleteIssue",
  ],
  SCRUM_MASTER: [
    ...CONTRIBUTOR_CAPABILITIES,
    "updateAnyIssue",
    "manageSprints",
  ],
  DEVELOPER: CONTRIBUTOR_CAPABILITIES,
  QA_ENGINEER: CONTRIBUTOR_CAPABILITIES,
  DESIGNER: CONTRIBUTOR_CAPABILITIES,
  BUSINESS_ANALYST: CONTRIBUTOR_CAPABILITIES,
  CONTRIBUTOR: CONTRIBUTOR_CAPABILITIES,
  MEMBER: CONTRIBUTOR_CAPABILITIES,
  VIEWER: VIEW_CAPABILITIES,
  STAKEHOLDER: VIEW_CAPABILITIES,
};

export function projectRoleHasCapability(
  role: ProjectRole | null,
  capability: ProjectCapability,
) {
  if (!role) {
    return false;
  }
  return PROJECT_ROLE_MATRIX[role].includes(capability);
}

export function isProjectLeadRole(role: ProjectRole | null) {
  return projectRoleHasCapability(role, "manage");
}

export function isProjectContributorRole(role: ProjectRole | null) {
  return projectRoleHasCapability(role, "createIssue");
}

export function isProjectViewerRole(role: ProjectRole | null) {
  return role !== null && !isProjectContributorRole(role);
}
