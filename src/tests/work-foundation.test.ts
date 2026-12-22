import { describe, expect, it } from "vitest";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  canChangeProjectLifecycle,
  canCreateIssue,
  canManageProject,
  canUpdateIssue,
} from "@/lib/project-access";
import { canTransitionProjectStatus } from "@/lib/project-constants";
import { isSelfIssueLink, wouldCreateBlockingCycle } from "@/lib/issue-links";
import { projectHealth, ratioPercent } from "@/lib/project-metrics";
import {
  isProjectContributorRole,
  isProjectLeadRole,
  projectRoleHasCapability,
} from "@/lib/project-role-permissions";
import { isWorkflowTransitionAllowed } from "@/lib/workflow-transitions";

const admin = {
  id: "admin",
  permissions: ROLE_PERMISSIONS.ADMIN,
  roles: ["ADMIN"],
};
const employee = {
  id: "emp",
  permissions: ROLE_PERMISSIONS.EMPLOYEE,
  roles: ["EMPLOYEE"],
};

describe("project role matrix", () => {
  it("keeps lead, member, and viewer behavior", () => {
    expect(isProjectLeadRole("LEAD")).toBe(true);
    expect(isProjectContributorRole("MEMBER")).toBe(true);
    expect(projectRoleHasCapability("VIEWER", "createIssue")).toBe(false);
    expect(canCreateIssue(employee, "DEVELOPER")).toBe(true);
    expect(canCreateIssue(employee, "STAKEHOLDER")).toBe(false);
  });

  it("lets product owners update any issue and blocks stakeholders", () => {
    expect(
      canUpdateIssue(employee, "PRODUCT_OWNER", {
        assigneeId: "other",
        reporterId: "other",
      }),
    ).toBe(true);
    expect(
      canUpdateIssue(employee, "STAKEHOLDER", {
        assigneeId: "emp",
        reporterId: "emp",
      }),
    ).toBe(false);
  });

  it("restricts lifecycle changes to project managers and admins", () => {
    expect(canChangeProjectLifecycle(admin, null)).toBe(true);
    expect(canManageProject(employee, "PROJECT_MANAGER")).toBe(false);
    expect(canChangeProjectLifecycle(employee, "MEMBER")).toBe(false);
  });
});

describe("project lifecycle", () => {
  it("allows documented status transitions and blocks others", () => {
    expect(canTransitionProjectStatus("DRAFT", "ACTIVE")).toBe(true);
    expect(canTransitionProjectStatus("COMPLETED", "DRAFT")).toBe(false);
    expect(canTransitionProjectStatus("ARCHIVED", "ACTIVE")).toBe(true);
  });
});

describe("workflow transitions", () => {
  it("allows any change when no transitions exist and otherwise enforces the list", () => {
    expect(
      isWorkflowTransitionAllowed({
        fromStatusId: "a",
        toStatusId: "b",
        transitions: [],
      }),
    ).toBe(true);
    expect(
      isWorkflowTransitionAllowed({
        fromStatusId: "a",
        toStatusId: "c",
        transitions: [{ fromStatusId: "a", toStatusId: "b" }],
      }),
    ).toBe(false);
  });
});

describe("issue links", () => {
  it("rejects self links and blocking cycles", () => {
    expect(isSelfIssueLink("a", "a")).toBe(true);
    expect(
      wouldCreateBlockingCycle({
        sourceIssueId: "a",
        targetIssueId: "b",
        blockingEdges: [{ sourceIssueId: "b", targetIssueId: "a" }],
      }),
    ).toBe(true);
    expect(
      wouldCreateBlockingCycle({
        sourceIssueId: "a",
        targetIssueId: "c",
        blockingEdges: [{ sourceIssueId: "a", targetIssueId: "b" }],
      }),
    ).toBe(false);
  });
});

describe("project metrics", () => {
  it("defines progress as completed issues over total issues", () => {
    expect(ratioPercent(1, 4)).toBe(25);
    expect(ratioPercent(0, 0)).toBe(0);
    expect(
      projectHealth({ overdueWork: 1, blockedWork: 0, status: "ACTIVE" }),
    ).toBe("At risk");
  });
});
