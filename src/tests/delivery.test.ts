import { describe, expect, it } from "vitest";
import {
  canConvertFailedTest,
  generateReleaseNotes,
  linkedWorkProgress,
  nextTestCaseKey,
  releaseReadiness,
  riskSeverity,
} from "@/lib/delivery";
import { dateConflictWarnings, schedulingEdges } from "@/lib/schedule";
import { canManageProject } from "@/lib/project-access";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

const employee = {
  id: "emp",
  permissions: ROLE_PERMISSIONS.EMPLOYEE,
  roles: ["EMPLOYEE"],
};

describe("delivery planning", () => {
  it("counts linked work once and does not invent progress", () => {
    expect(
      linkedWorkProgress([
        { statusCategory: "DONE" },
        { statusCategory: "DONE" },
        { statusCategory: "IN_PROGRESS" },
      ]),
    ).toEqual({ total: 3, completed: 2, percent: 67 });
    expect(linkedWorkProgress([])).toEqual({ total: 0, completed: 0, percent: 0 });
  });

  it("scores risk severity from probability and impact", () => {
    expect(riskSeverity(5, 5)).toBe("CRITICAL");
    expect(riskSeverity(3, 3)).toBe("MEDIUM");
    expect(riskSeverity(1, 1)).toBe("LOW");
  });

  it("generates release notes without marking unresolved work done", () => {
    const notes = generateReleaseNotes({
      name: "CORE launch",
      version: "1.0.0",
      issues: [
        { issueKey: "CORE-1", title: "Done item", statusCategory: "DONE", type: "TASK" },
        { issueKey: "CORE-2", title: "Open bug", statusCategory: "TODO", type: "BUG" },
      ],
    });
    expect(notes).toContain("CORE-1 Done item");
    expect(notes).toContain("CORE-2 Open bug");
    expect(notes).toContain("Unresolved bugs: 1");
    expect(
      releaseReadiness({
        unresolvedCount: 1,
        unresolvedBugs: 1,
        checklistDone: 3,
        checklistTotal: 3,
        failedTests: 0,
      }),
    ).toBe("AT_RISK");
  });

  it("creates sequential test keys and only converts failed tests once", () => {
    expect(nextTestCaseKey(["CORE-TC-001", "CORE-TC-002"], "CORE")).toBe("CORE-TC-003");
    expect(canConvertFailedTest("FAIL", null)).toBe(true);
    expect(canConvertFailedTest("FAIL", "bug-id")).toBe(false);
    expect(canConvertFailedTest("PASS", null)).toBe(false);
  });

  it("warns on start-to-start conflicts without moving dates", () => {
    const edges = schedulingEdges([
      {
        sourceIssueId: "a",
        targetIssueId: "b",
        linkType: "BLOCKS",
        dependencyKind: "START_TO_START",
      },
    ]);
    const warnings = dateConflictWarnings(
      [
        { id: "a", issueKey: "CORE-1", startDate: "2026-12-18", dueDate: "2026-12-20" },
        { id: "b", issueKey: "CORE-2", startDate: "2026-12-16", dueDate: "2026-12-19" },
      ],
      edges,
    );
    expect(warnings[0]?.message).toContain("Dates were not moved");
  });

  it("lets project admins manage releases and blocks viewers", () => {
    const admin = {
      id: "admin",
      permissions: ROLE_PERMISSIONS.SUPER_ADMIN,
      roles: ["SUPER_ADMIN"],
    };
    expect(canManageProject(admin, "PROJECT_MANAGER")).toBe(true);
    expect(canManageProject(employee, "VIEWER")).toBe(false);
  });
});
