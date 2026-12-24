import { describe, expect, it } from "vitest";
import { getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

describe("role-aware navigation", () => {
  it("shows project planning navigation to a super admin", () => {
    const labels = getVisibleNavigation(ROLE_PERMISSIONS.SUPER_ADMIN).map((item) => item.label);

    expect(labels).toEqual([
      "Overview",
      "My Work",
      "Plan",
      "Projects",
      "Teams",
      "Attendance",
      "Leave",
      "Members",
      "Notifications",
      "Settings",
    ]);
  });

  it("hides member administration from an employee", () => {
    const labels = getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE).map((item) => item.label);

    expect(labels).toContain("Projects");
    expect(labels).toContain("My Work");
    expect(labels).toContain("Plan");
    expect(labels).toContain("Teams");
    expect(labels).toContain("Attendance");
    expect(labels).toContain("Leave");
    expect(labels).not.toContain("Settings");
    expect(labels).not.toContain("Members");
  });
});
