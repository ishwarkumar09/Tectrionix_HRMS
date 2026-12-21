import { describe, expect, it } from "vitest";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  canManageSprints,
  canMoveSprintIssues,
} from "@/lib/project-access";
import {
  canAssignIssueToSprint,
  canCompleteSprint,
  canStartSprint,
  isCapacityExceeded,
  resolveUnfinishedDestination,
  splitSprintIssues,
  sumStoryPoints,
} from "@/lib/sprint-planning";

const admin = {
  id: "admin",
  permissions: ROLE_PERMISSIONS.ADMIN,
  roles: ["ADMIN"],
};
const teamLead = {
  id: "lead",
  permissions: ROLE_PERMISSIONS.TEAM_LEAD,
  roles: ["TEAM_LEAD"],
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

describe("sprint authorization", () => {
  it("lets admins and project leads manage sprints", () => {
    expect(canManageSprints(admin, null)).toBe(true);
    expect(canManageSprints(teamLead, "LEAD")).toBe(true);
    expect(canManageSprints(employee, "MEMBER")).toBe(false);
    expect(canManageSprints(viewer, "VIEWER")).toBe(false);
  });

  it("lets project members move issues and blocks viewers", () => {
    expect(canMoveSprintIssues(employee, "MEMBER")).toBe(true);
    expect(canMoveSprintIssues(viewer, "VIEWER")).toBe(false);
    expect(canMoveSprintIssues(employee, null)).toBe(false);
  });
});

describe("sprint transitions and capacity", () => {
  it("starts only a planned sprint when none is active", () => {
    expect(canStartSprint("PLANNED", false)).toBe(true);
    expect(canStartSprint("PLANNED", true)).toBe(false);
    expect(canStartSprint("ACTIVE", false)).toBe(false);
    expect(canCompleteSprint("ACTIVE")).toBe(true);
    expect(canCompleteSprint("PLANNED")).toBe(false);
  });

  it("calculates capacity from story points and warns when exceeded", () => {
    expect(sumStoryPoints([{ storyPoints: 5 }, { storyPoints: null }, { storyPoints: 8 }])).toBe(13);
    expect(isCapacityExceeded(13, 10)).toBe(true);
    expect(isCapacityExceeded(10, 10)).toBe(false);
  });

  it("splits completed and unfinished issues and moves unfinished work", () => {
    const split = splitSprintIssues([
      { id: "1", storyPoints: 3, statusCategory: "DONE" },
      { id: "2", storyPoints: 5, statusCategory: "IN_PROGRESS" },
      { id: "3", storyPoints: 2, statusCategory: "TODO" },
    ]);
    expect(split.completed.map((issue) => issue.id)).toEqual(["1"]);
    expect(split.unfinished.map((issue) => issue.id)).toEqual(["2", "3"]);
    expect(resolveUnfinishedDestination("backlog", "sprint-2")).toBeNull();
    expect(resolveUnfinishedDestination("next", "sprint-2")).toBe("sprint-2");
    expect(() => resolveUnfinishedDestination("next", null)).toThrow(
      "There is no planned sprint to receive unfinished issues.",
    );
  });

  it("allows planning into planned or active sprints only", () => {
    expect(canAssignIssueToSprint(null)).toBe(true);
    expect(canAssignIssueToSprint("PLANNED")).toBe(true);
    expect(canAssignIssueToSprint("ACTIVE")).toBe(true);
    expect(canAssignIssueToSprint("COMPLETED")).toBe(false);
  });
});
