import { describe, expect, it } from "vitest";
import {
  aggregateStoryPoints,
  countLeaveDays,
  issuesForCapacityAggregation,
  memberCapacityHours,
  remainingStoryPoints,
  sprintDatesAreComplete,
  workingDates,
} from "@/lib/capacity";
import { canCancelSprint, canUseKanbanBoard, resolveUnfinishedDestination } from "@/lib/sprint-planning";

const issues = [
  { id: "parent", parentId: null, storyPoints: 8, statusCategory: "IN_PROGRESS" },
  { id: "child", parentId: "parent", storyPoints: 3, statusCategory: "TODO" },
  { id: "leaf", parentId: null, storyPoints: 5, statusCategory: "DONE" },
];

describe("capacity aggregation", () => {
  it("keeps the historical parent-and-child sum as the default", () => {
    expect(aggregateStoryPoints(issues)).toBe(16);
    expect(aggregateStoryPoints(issues, "ALL_ISSUES")).toBe(16);
  });

  it("can count leaf issues or parent issues without changing stored history", () => {
    expect(issuesForCapacityAggregation(issues, "LEAF_ONLY").map((issue) => issue.id)).toEqual([
      "child",
      "leaf",
    ]);
    expect(aggregateStoryPoints(issues, "LEAF_ONLY")).toBe(8);
    expect(aggregateStoryPoints(issues, "PARENT_ONLY")).toBe(13);
    expect(remainingStoryPoints(issues, "ALL_ISSUES")).toBe(11);
  });
});

describe("capacity calendars", () => {
  it("excludes weekends and holidays from working days", () => {
    expect(workingDates({ startDate: "2026-12-18", endDate: "2026-12-22", holidays: ["2026-12-21"] })).toEqual([
      "2026-12-18",
      "2026-12-22",
    ]);
  });

  it("reduces hours for leave and part-time schedules", () => {
    expect(
      countLeaveDays({
        workingDates: ["2026-12-18", "2026-12-22"],
        leaveRanges: [{ startDate: "2026-12-18", endDate: "2026-12-18", isHalfDay: true }],
      }),
    ).toBe(0.5);
    expect(
      memberCapacityHours({
        workingDayCount: 10,
        leaveDays: 1,
        dailyHours: 8,
        employmentType: "PART_TIME",
      }),
    ).toBe(36);
  });

  it("requires complete sprint dates before start", () => {
    expect(sprintDatesAreComplete("2026-12-15", "2026-12-28")).toBe(true);
    expect(sprintDatesAreComplete(null, "2026-12-28")).toBe(false);
    expect(sprintDatesAreComplete("2026-12-28", "2026-12-15")).toBe(false);
  });
});

describe("sprint lifecycle helpers", () => {
  it("cancels only planned sprints and allows Kanban boards without Scrum", () => {
    expect(canCancelSprint("PLANNED")).toBe(true);
    expect(canCancelSprint("ACTIVE")).toBe(false);
    expect(canUseKanbanBoard("KANBAN")).toBe(true);
    expect(canUseKanbanBoard("SCRUM")).toBe(false);
  });

  it("moves unfinished work to a selected destination sprint", () => {
    expect(resolveUnfinishedDestination("sprint", "sprint-2", "sprint-3")).toBe("sprint-3");
    expect(() => resolveUnfinishedDestination("sprint", "sprint-2", null)).toThrow(
      "Choose a destination sprint for unfinished issues.",
    );
  });
});
