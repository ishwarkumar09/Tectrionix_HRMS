import { describe, expect, it } from "vitest";
import {
  applyOptimisticMove,
  groupIssuesByStatus,
  groupStandupIssues,
  isIssueOverdue,
  issueMatchesBoardFilters,
  neighborsForDrop,
  overdueIssues,
  standupHighlight,
  type BoardIssue,
} from "@/lib/board";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import { canMoveBoardIssue, canViewProject } from "@/lib/project-access";
import { evenRanks, rankBetween, ranksAreOrdered, sortByRank } from "@/lib/rank";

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

function issue(overrides: Partial<BoardIssue> & Pick<BoardIssue, "id" | "issueKey">): BoardIssue {
  return {
    title: overrides.title ?? overrides.issueKey,
    type: "TASK",
    priority: "MEDIUM",
    statusId: "todo",
    statusName: "To Do",
    statusCategory: "TODO",
    assigneeId: "emp",
    assigneeName: "Emp",
    storyPoints: 3,
    isBlocked: false,
    dueDate: null,
    rankOrder: "U",
    updatedAt: "2026-12-21T10:00:00.000Z",
    reporterId: "lead",
    parentId: null,
    childCount: 0,
    completedDescendants: 0,
    totalDescendants: 0,
    progressPercent: 0,
    ...overrides,
  };
}

describe("fractional rank ordering", () => {
  it("creates ordered ranks between neighbors and existing timestamp keys", () => {
    const first = rankBetween(null, null);
    const after = rankBetween(first, null);
    const before = rankBetween(null, first);
    const timestamp = "00001797854270843";
    const mid = rankBetween(timestamp, "00001797854270844");

    expect(before < first && first < after).toBe(true);
    expect(timestamp < mid && mid < "00001797854270844").toBe(true);
    expect(ranksAreOrdered(evenRanks(6))).toBe(true);
  });

  it("keeps a stable order after inserting between adjacent ranks", () => {
    const inserted = rankBetween("a", "b");
    expect("a" < inserted && inserted < "b").toBe(true);
    expect(
      sortByRank([
        { rankOrder: "b", issueKey: "CORE-2" },
        { rankOrder: inserted, issueKey: "CORE-3" },
        { rankOrder: "a", issueKey: "CORE-1" },
      ]).map((row) => row.issueKey),
    ).toEqual(["CORE-1", "CORE-3", "CORE-2"]);
  });
});

describe("board moves and filters", () => {
  const todo = issue({ id: "1", issueKey: "CORE-1", rankOrder: "A" });
  const next = issue({ id: "2", issueKey: "CORE-2", rankOrder: "C" });
  const blocked = issue({
    id: "3",
    issueKey: "CORE-3",
    rankOrder: "B",
    isBlocked: true,
    statusId: "doing",
    statusName: "In Progress",
    statusCategory: "IN_PROGRESS",
  });

  it("computes drop neighbors from the current column order", () => {
    expect(neighborsForDrop([todo, next], "3", "2")).toEqual({
      previousIssueId: "1",
      nextIssueId: "2",
    });
    expect(neighborsForDrop([todo, next], "1", null)).toEqual({
      previousIssueId: "2",
      nextIssueId: null,
    });
  });

  it("filters cards and groups them by workflow status", () => {
    expect(issueMatchesBoardFilters(blocked, { blocked: "true" })).toBe(true);
    expect(issueMatchesBoardFilters(todo, { q: "core-1" })).toBe(true);
    const grouped = groupIssuesByStatus(
      [todo, blocked],
      [
        { id: "todo", name: "To Do", category: "TODO", orderIndex: 0, color: null },
        { id: "doing", name: "In Progress", category: "IN_PROGRESS", orderIndex: 1, color: null },
      ],
    );
    expect(grouped.get("todo")?.map((row) => row.id)).toEqual(["1"]);
    expect(grouped.get("doing")?.map((row) => row.id)).toEqual(["3"]);
  });

  it("applies an optimistic status and rank change", () => {
    const moved = applyOptimisticMove([todo], {
      issueId: "1",
      statusId: "doing",
      statusName: "In Progress",
      statusCategory: "IN_PROGRESS",
      previousIssueId: null,
      nextIssueId: null,
      rankOrder: "M",
    });
    expect(moved[0]?.statusId).toBe("doing");
    expect(moved[0]?.rankOrder).toBe("M");
  });
});

describe("standup grouping", () => {
  it("groups by assignee and highlights blocked, overdue, and review work", () => {
    const review = issue({
      id: "4",
      issueKey: "CORE-4",
      statusName: "In Review",
      statusCategory: "IN_PROGRESS",
      assigneeId: "lead",
      assigneeName: "Lead",
    });
    const overdue = issue({
      id: "5",
      issueKey: "CORE-5",
      dueDate: "2026-12-01",
      assigneeId: null,
      assigneeName: null,
    });
    const groups = groupStandupIssues([review, overdue]);
    expect(groups.map((group) => group.assigneeName)).toEqual(["Lead", "Unassigned"]);
    expect(standupHighlight(review)).toBe("In Review");
    expect(isIssueOverdue(overdue, "2026-12-21")).toBe(true);
    expect(overdueIssues([overdue], "2026-12-21")).toHaveLength(1);
  });
});

describe("board authorization", () => {
  it("lets members move issues they can update and blocks viewers", () => {
    expect(canViewProject(employee, "MEMBER")).toBe(true);
    expect(
      canMoveBoardIssue(employee, "MEMBER", { assigneeId: "emp", reporterId: "lead" }),
    ).toBe(true);
    expect(
      canMoveBoardIssue(employee, "MEMBER", { assigneeId: "other", reporterId: "lead" }),
    ).toBe(false);
    expect(
      canMoveBoardIssue(viewer, "VIEWER", { assigneeId: "viewer", reporterId: "lead" }),
    ).toBe(false);
    expect(canMoveBoardIssue(admin, null, { assigneeId: "other", reporterId: "lead" })).toBe(
      true,
    );
  });
});
