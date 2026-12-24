import { describe, expect, it } from "vitest";
import {
  changedIssueFields,
  issueStatusMessage,
  issueUpdateMessage,
} from "@/lib/issue-change-summary";

const base = {
  title: "Ship dashboard",
  description: "Initial",
  type: "TASK",
  priority: "MEDIUM",
  statusId: "todo",
  parentId: null,
  assigneeId: "user-1",
  storyPoints: 3,
  estimateMinutes: 60,
  remainingEstimateMinutes: 60,
  startDate: null,
  dueDate: "2026-12-24",
};

describe("issue email summaries", () => {
  it("lists the ticket fields that changed", () => {
    expect(
      changedIssueFields(base, {
        ...base,
        title: "Ship team dashboard",
        priority: "HIGH",
      }),
    ).toEqual(["title", "priority"]);
  });

  it("describes ticket updates and stage changes", () => {
    expect(
      issueUpdateMessage({
        actorName: "Super Admin",
        issueKey: "CORE-1",
        title: "Ship dashboard",
        fields: ["title", "priority"],
      }),
    ).toBe("Super Admin updated title and priority on CORE-1 · Ship dashboard.");
    expect(
      issueStatusMessage({
        actorName: "Demo Lead",
        issueKey: "CORE-1",
        title: "Ship dashboard",
        fromStatusName: "To Do",
        toStatusName: "In Progress",
      }),
    ).toBe("Demo Lead moved CORE-1 · Ship dashboard from To Do to In Progress.");
  });
});
