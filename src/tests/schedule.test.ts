import { describe, expect, it } from "vitest";
import {
  computeCriticalPath,
  dateConflictWarnings,
  detectDependencyCycles,
  finishToStartEdges,
  rollupParentWindows,
} from "@/lib/schedule";
import { applyWorkViewFilters, parseWorkViewSearchParams, workViewHref } from "@/lib/work-views";

const issues = [
  {
    id: "a",
    issueKey: "CORE-1",
    parentId: null,
    startDate: "2026-12-15",
    dueDate: "2026-12-17",
  },
  {
    id: "b",
    issueKey: "CORE-2",
    parentId: null,
    startDate: "2026-12-16",
    dueDate: "2026-12-18",
  },
  {
    id: "c",
    issueKey: "CORE-3",
    parentId: "a",
    startDate: "2026-12-15",
    dueDate: "2026-12-16",
  },
];

describe("schedule graph", () => {
  it("builds finish-to-start edges from named links", () => {
    expect(
      finishToStartEdges([
        { sourceIssueId: "a", targetIssueId: "b", linkType: "BLOCKS" },
        { sourceIssueId: "b", targetIssueId: "a", linkType: "DEPENDS_ON" },
      ]),
    ).toEqual([
      { predecessorId: "a", successorId: "b", linkType: "BLOCKS", relation: "FS" },
      { predecessorId: "a", successorId: "b", linkType: "DEPENDS_ON", relation: "FS" },
    ]);
  });

  it("detects cycles and refuses a fake critical path", () => {
    const edges = finishToStartEdges([
      { sourceIssueId: "a", targetIssueId: "b", linkType: "BLOCKS" },
      { sourceIssueId: "b", targetIssueId: "a", linkType: "BLOCKS" },
    ]);
    expect(detectDependencyCycles(edges).length).toBeGreaterThan(0);
    const result = computeCriticalPath(issues, [
      { sourceIssueId: "a", targetIssueId: "b", linkType: "BLOCKS" },
      { sourceIssueId: "b", targetIssueId: "a", linkType: "BLOCKS" },
    ]);
    expect(result.path).toEqual([]);
    expect(result.cycles.length).toBeGreaterThan(0);
  });

  it("computes a real zero-slack critical path", () => {
    const result = computeCriticalPath(issues, [
      { sourceIssueId: "a", targetIssueId: "b", linkType: "BLOCKS" },
    ]);
    expect(result.cycles).toEqual([]);
    expect(result.projectDurationDays).toBe(6);
    expect(result.nodes.find((node) => node.id === "a")?.critical).toBe(true);
    expect(result.nodes.find((node) => node.id === "b")?.critical).toBe(true);
    expect(result.documentedLogic).toContain("zero-slack");
  });

  it("warns on date conflicts without moving dates", () => {
    const warnings = dateConflictWarnings(
      issues,
      finishToStartEdges([{ sourceIssueId: "a", targetIssueId: "b", linkType: "BLOCKS" }]),
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.message).toContain("Dates were not moved");
  });

  it("rolls parent windows up from children without double counting work", () => {
    const windows = rollupParentWindows(issues);
    expect(windows.get("a")).toEqual({ startDate: "2026-12-15", dueDate: "2026-12-17" });
  });
});

describe("work views", () => {
  it("parses shared filters and preserves them in view links", () => {
    const filters = parseWorkViewSearchParams({
      view: "gantt",
      q: "CORE-1",
      blocked: "true",
      scale: "month",
    });
    expect(filters.view).toBe("gantt");
    expect(workViewHref("proj", filters)).toContain("view=gantt");
    expect(workViewHref("proj", { ...filters, view: "board" })).toBe("/projects/proj/board");
  });

  it("filters inaccessible-looking rows only by the selected criteria", () => {
    const rows = applyWorkViewFilters(
      [
        {
          issueKey: "CORE-1",
          title: "Board",
          assigneeId: "u1",
          priority: "HIGH",
          type: "STORY",
          statusId: "s1",
          sprintId: "sp1",
          isBlocked: false,
        },
        {
          issueKey: "CORE-3",
          title: "Blocked",
          assigneeId: "u1",
          priority: "URGENT",
          type: "BUG",
          statusId: "s1",
          sprintId: "sp1",
          isBlocked: true,
        },
      ],
      parseWorkViewSearchParams({ blocked: "true" }),
    );
    expect(rows.map((row) => row.issueKey)).toEqual(["CORE-3"]);
  });
});
