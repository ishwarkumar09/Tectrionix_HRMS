import { describe, expect, it } from "vitest";
import {
  buildChildrenByParent,
  collectDescendantIds,
  listEligibleParentIds,
  wouldCreateIssueCycle,
} from "@/lib/issue-hierarchy";
import {
  calculateIssueProgress,
  parentCompletionRequiresAcknowledgement,
} from "@/lib/issue-progress";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  canAssignIssue,
  canCreateIssue,
  canUpdateIssue,
} from "@/lib/project-access";

const nodes = [
  { id: "epic", parentId: null },
  { id: "story", parentId: "epic" },
  { id: "task", parentId: "story" },
  { id: "sub-a", parentId: "task" },
  { id: "sub-b", parentId: "task" },
  { id: "other", parentId: null },
];

describe("unlimited issue hierarchy", () => {
  it("collects descendants across multiple nesting levels", () => {
    const children = buildChildrenByParent(nodes);
    expect(collectDescendantIds("epic", children)).toEqual([
      "story",
      "task",
      "sub-a",
      "sub-b",
    ]);
  });

  it("rejects self-parent, descendant-parent, and cycles", () => {
    const parents = new Map(nodes.map((node) => [node.id, node.parentId]));
    expect(wouldCreateIssueCycle("epic", "epic", parents)).toBe(true);
    expect(wouldCreateIssueCycle("epic", "sub-a", parents)).toBe(true);
    expect(wouldCreateIssueCycle("task", "other", parents)).toBe(false);
  });

  it("excludes the issue and its descendants from parent candidates", () => {
    expect(listEligibleParentIds(nodes, "story").sort()).toEqual(["epic", "other"]);
  });
});

describe("recursive progress", () => {
  const progressNodes = [
    { id: "epic", parentId: null, statusCategory: "IN_PROGRESS" },
    { id: "story", parentId: "epic", statusCategory: "DONE" },
    { id: "task", parentId: "story", statusCategory: "TODO" },
    { id: "sub-a", parentId: "task", statusCategory: "DONE" },
    { id: "sub-b", parentId: "task", statusCategory: "IN_PROGRESS" },
  ];

  it("returns zero progress when there are no descendants", () => {
    const children = buildChildrenByParent(progressNodes);
    expect(calculateIssueProgress("sub-a", progressNodes, children)).toEqual({
      totalDescendants: 0,
      completedDescendants: 0,
      incompleteDescendants: 0,
      percent: 0,
    });
  });

  it("counts a single incomplete child", () => {
    const nodes = [
      { id: "parent", parentId: null, statusCategory: "IN_PROGRESS" },
      { id: "child", parentId: "parent", statusCategory: "TODO" },
    ];
    const children = buildChildrenByParent(nodes);
    expect(calculateIssueProgress("parent", nodes, children)).toEqual({
      totalDescendants: 1,
      completedDescendants: 0,
      incompleteDescendants: 1,
      percent: 0,
    });
  });

  it("updates progress after a descendant status change", () => {
    const before = [
      { id: "parent", parentId: null, statusCategory: "IN_PROGRESS" },
      { id: "child", parentId: "parent", statusCategory: "TODO" },
    ];
    const after = before.map((node) =>
      node.id === "child" ? { ...node, statusCategory: "DONE" } : node,
    );
    expect(calculateIssueProgress("parent", before, buildChildrenByParent(before)).percent).toBe(0);
    expect(calculateIssueProgress("parent", after, buildChildrenByParent(after))).toEqual({
      totalDescendants: 1,
      completedDescendants: 1,
      incompleteDescendants: 0,
      percent: 100,
    });
  });

  it("counts nested completed and incomplete descendants", () => {
    const children = buildChildrenByParent(progressNodes);
    expect(calculateIssueProgress("epic", progressNodes, children)).toEqual({
      totalDescendants: 4,
      completedDescendants: 2,
      incompleteDescendants: 2,
      percent: 50,
    });
    expect(calculateIssueProgress("task", progressNodes, children).percent).toBe(50);
  });

  it("reports full completion when every descendant is done", () => {
    const done = progressNodes.map((node) =>
      node.id === "epic" ? node : { ...node, statusCategory: "DONE" },
    );
    const children = buildChildrenByParent(done);
    expect(calculateIssueProgress("epic", done, children).incompleteDescendants).toBe(0);
    expect(calculateIssueProgress("epic", done, children).percent).toBe(100);
  });
});

describe("parent completion acknowledgement", () => {
  it("requires acknowledgement only when moving to done with incomplete descendants", () => {
    expect(
      parentCompletionRequiresAcknowledgement({
        nextCategory: "DONE",
        currentCategory: "IN_PROGRESS",
        incompleteDescendants: 2,
        acknowledged: false,
      }),
    ).toBe(true);
    expect(
      parentCompletionRequiresAcknowledgement({
        nextCategory: "DONE",
        currentCategory: "IN_PROGRESS",
        incompleteDescendants: 2,
        acknowledged: true,
      }),
    ).toBe(false);
    expect(
      parentCompletionRequiresAcknowledgement({
        nextCategory: "DONE",
        currentCategory: "IN_PROGRESS",
        incompleteDescendants: 0,
        acknowledged: false,
      }),
    ).toBe(false);
  });
});

describe("hierarchy permissions", () => {
  const employee = {
    id: "emp",
    permissions: ROLE_PERMISSIONS.EMPLOYEE,
    roles: ["EMPLOYEE"],
  };
  const teamLead = {
    id: "lead",
    permissions: ROLE_PERMISSIONS.TEAM_LEAD,
    roles: ["TEAM_LEAD"],
  };
  const viewer = {
    id: "viewer",
    permissions: ROLE_PERMISSIONS.VIEWER,
    roles: ["VIEWER"],
  };

  it("lets employees create children and blocks viewers", () => {
    expect(canCreateIssue(employee, "MEMBER")).toBe(true);
    expect(canCreateIssue(viewer, "VIEWER")).toBe(false);
  });

  it("evaluates child updates against the child issue", () => {
    expect(
      canUpdateIssue(employee, "MEMBER", { assigneeId: "emp", reporterId: "other" }),
    ).toBe(true);
    expect(
      canUpdateIssue(employee, "MEMBER", { assigneeId: "other", reporterId: "other" }),
    ).toBe(false);
  });

  it("lets team leads assign and blocks employees", () => {
    expect(canAssignIssue(teamLead, "LEAD")).toBe(true);
    expect(canAssignIssue(employee, "MEMBER")).toBe(false);
  });
});
