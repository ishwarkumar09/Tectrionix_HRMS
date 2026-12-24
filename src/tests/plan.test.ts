import { describe, expect, it } from "vitest";
import {
  buildMemberPlan,
  endOfMonth,
  issueInPlanPeriod,
  issueOccursOn,
  planPeriod,
  startOfWeek,
} from "@/lib/plan";
import type { WorkloadIssue } from "@/lib/workload";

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
    remainingEstimateMinutes: 60,
    estimateMinutes: null,
    storyPoints: null,
    isBlocked: false,
    ...overrides,
  };
}

describe("plan periods", () => {
  it("builds a Monday-start week and a full month grid", () => {
    expect(startOfWeek("2026-12-24", 1)).toBe("2026-12-21");
    expect(endOfMonth("2026-12-24")).toBe("2026-12-31");
    const week = planPeriod({ anchor: "2026-12-24", view: "week", weekStartsOn: 1 });
    expect(week.dates).toHaveLength(7);
    expect(week.start).toBe("2026-12-21");
    const month = planPeriod({ anchor: "2026-12-24", view: "month", weekStartsOn: 1 });
    expect(month.start).toBe("2026-12-01");
    expect(month.end).toBe("2026-12-31");
    expect(month.dates[0]).toBe("2026-11-30");
  });
});

describe("member plans", () => {
  it("places dated work on the matching days and keeps undated work unscheduled", () => {
    const ranged = issue({
      id: "range",
      startDate: "2026-12-22",
      dueDate: "2026-12-24",
    });
    expect(issueOccursOn(ranged, "2026-12-23")).toBe(true);
    expect(issueOccursOn(ranged, "2026-12-25")).toBe(false);

    const plan = buildMemberPlan(
      [
        ranged,
        issue({ id: "due", issueKey: "CORE-2", dueDate: "2026-12-24" }),
        issue({ id: "late", issueKey: "CORE-3", dueDate: "2026-12-18" }),
        issue({ id: "open", issueKey: "CORE-4" }),
      ],
      {
        dates: planPeriod({ anchor: "2026-12-24", view: "week", weekStartsOn: 1 }).dates,
        periodStart: "2026-12-21",
        periodEnd: "2026-12-27",
      },
    );

    expect(plan.days.find((day) => day.date === "2026-12-24")?.issues.map((row) => row.id)).toEqual([
      "range",
      "due",
    ]);
    expect(plan.overdue.map((row) => row.id)).toEqual(["late"]);
    expect(plan.unscheduled.map((row) => row.id)).toEqual(["open"]);
    expect(plan.plannedCount).toBe(2);
  });

  it("keeps period work and overdue work in the selected week or month", () => {
    expect(
      issueInPlanPeriod(
        issue({ startDate: "2026-12-22", dueDate: "2026-12-24" }),
        "2026-12-21",
        "2026-12-27",
      ),
    ).toBe(true);
    expect(
      issueInPlanPeriod(issue({ dueDate: "2026-12-18" }), "2026-12-21", "2026-12-27"),
    ).toBe(true);
    expect(
      issueInPlanPeriod(issue({ dueDate: "2026-12-30" }), "2026-12-21", "2026-12-27"),
    ).toBe(false);
    expect(issueInPlanPeriod(issue(), "2026-12-21", "2026-12-27")).toBe(false);
  });
});
