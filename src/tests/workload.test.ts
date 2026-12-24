import { describe, expect, it } from "vitest";
import {
  dailyCapacityHours,
  isBacklogTask,
  isDailyTask,
  issueAllocatedMinutes,
  summarizeWorkload,
  type WorkloadIssue,
} from "@/lib/workload";

function issue(overrides: Partial<WorkloadIssue> = {}): WorkloadIssue {
  return {
    id: "1",
    issueKey: "CORE-1",
    title: "Ship dashboard",
    projectId: "p1",
    projectName: "Core",
    type: "TASK",
    priority: "MEDIUM",
    statusName: "To Do",
    statusCategory: "TODO",
    sprintId: null,
    sprintName: null,
    sprintStatus: null,
    startDate: null,
    dueDate: null,
    remainingEstimateMinutes: null,
    estimateMinutes: null,
    storyPoints: null,
    isBlocked: false,
    ...overrides,
  };
}

describe("workload classification", () => {
  it("treats in-progress, active-sprint, and due work as daily tasks", () => {
    expect(isDailyTask(issue({ statusCategory: "IN_PROGRESS" }), "2026-12-24")).toBe(true);
    expect(isDailyTask(issue({ sprintStatus: "ACTIVE", sprintId: "s1" }), "2026-12-24")).toBe(true);
    expect(isDailyTask(issue({ dueDate: "2026-12-24" }), "2026-12-24")).toBe(true);
    expect(isDailyTask(issue({ dueDate: "2026-12-23" }), "2026-12-24")).toBe(true);
    expect(isDailyTask(issue({ dueDate: "2026-12-25" }), "2026-12-24")).toBe(false);
    expect(isDailyTask(issue({ statusCategory: "DONE", dueDate: "2026-12-24" }), "2026-12-24")).toBe(
      false,
    );
  });

  it("keeps unsprinted open work on the personal backlog", () => {
    expect(isBacklogTask(issue())).toBe(true);
    expect(isBacklogTask(issue({ sprintId: "s1", sprintStatus: "ACTIVE" }))).toBe(false);
    expect(isBacklogTask(issue({ statusCategory: "DONE" }))).toBe(false);
    expect(
      summarizeWorkload([issue({ statusCategory: "IN_PROGRESS" })], { today: "2026-12-24" }).backlog,
    ).toEqual([]);
  });
});

describe("free time", () => {
  it("uses remaining estimates, then original estimates, then story points", () => {
    expect(issueAllocatedMinutes(issue({ remainingEstimateMinutes: 90 }))).toBe(90);
    expect(issueAllocatedMinutes(issue({ estimateMinutes: 45 }))).toBe(45);
    expect(issueAllocatedMinutes(issue({ storyPoints: 3 }))).toBe(180);
    expect(issueAllocatedMinutes(issue())).toBe(60);
  });

  it("gives no capacity on weekends or leave, and half hours for part time", () => {
    expect(dailyCapacityHours({ today: "2026-12-24" })).toBe(8);
    expect(dailyCapacityHours({ today: "2026-12-26" })).toBe(0);
    expect(dailyCapacityHours({ today: "2026-12-24", employmentType: "PART_TIME" })).toBe(4);
    expect(dailyCapacityHours({ today: "2026-12-24", employmentStatus: "ON_LEAVE" })).toBe(0);
  });

  it("subtracts daily task time from today's capacity", () => {
    const summary = summarizeWorkload(
      [
        issue({
          id: "daily",
          statusCategory: "IN_PROGRESS",
          remainingEstimateMinutes: 180,
        }),
        issue({
          id: "backlog",
          issueKey: "CORE-2",
          sprintId: null,
        }),
        issue({
          id: "done",
          issueKey: "CORE-3",
          statusCategory: "DONE",
          sprintId: "s1",
          sprintStatus: "ACTIVE",
        }),
      ],
      { today: "2026-12-24" },
    );

    expect(summary.dailyTasks.map((row) => row.id)).toEqual(["daily"]);
    expect(summary.backlog.map((row) => row.id)).toEqual(["backlog"]);
    expect(summary.allocatedHours).toBe(3);
    expect(summary.freeHours).toBe(5);
    expect(summary.overbookedHours).toBe(0);
  });
});
