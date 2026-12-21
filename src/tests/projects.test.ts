import { describe, expect, it } from "vitest";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import { wouldCreateIssueCycle } from "@/lib/issue-hierarchy";
import {
  canAssignIssue,
  canCreateIssue,
  canCreateProject,
  canUpdateIssue,
  canViewProject,
} from "@/lib/project-access";
import { formatIssueKey, PROJECT_KEY_PATTERN } from "@/lib/project-constants";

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
const viewer = {
  id: "viewer",
  permissions: ROLE_PERMISSIONS.VIEWER,
  roles: ["VIEWER"],
};

describe("project access", () => {
  it("lets admins view any project and requires membership for employees", () => {
    expect(canViewProject(admin, null)).toBe(true);
    expect(canViewProject(employee, null)).toBe(false);
    expect(canViewProject(employee, "MEMBER")).toBe(true);
  });

  it("allows project creation only with create permission", () => {
    expect(canCreateProject(admin)).toBe(true);
    expect(canCreateProject(employee)).toBe(false);
  });

  it("blocks viewers from creating issues and employees from assigning", () => {
    expect(canCreateIssue(employee, "MEMBER")).toBe(true);
    expect(canCreateIssue(viewer, "VIEWER")).toBe(false);
    expect(canAssignIssue(employee, "MEMBER")).toBe(false);
    expect(canAssignIssue(admin, null)).toBe(true);
  });

  it("lets employees update issues assigned to them", () => {
    expect(
      canUpdateIssue(employee, "MEMBER", { assigneeId: "emp", reporterId: "other" }),
    ).toBe(true);
    expect(
      canUpdateIssue(employee, "MEMBER", { assigneeId: "other", reporterId: "other" }),
    ).toBe(false);
  });
});

describe("issue keys and hierarchy", () => {
  it("formats sequential issue keys from the project key", () => {
    expect(PROJECT_KEY_PATTERN.test("CORE")).toBe(true);
    expect(formatIssueKey("CORE", 12)).toBe("CORE-12");
  });

  it("detects circular parent relationships", () => {
    const parents = new Map<string, string | null>([
      ["a", null],
      ["b", "a"],
      ["c", "b"],
    ]);
    expect(wouldCreateIssueCycle("a", "c", parents)).toBe(true);
    expect(wouldCreateIssueCycle("c", "a", parents)).toBe(false);
  });
});
