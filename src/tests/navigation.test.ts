import { describe, expect, it } from "vitest";
import { getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

describe("role-aware navigation", () => {
  it("shows settings and people administration to a super admin", () => {
    const items = getVisibleNavigation(ROLE_PERMISSIONS.SUPER_ADMIN);
    const labels = items.map((item) => item.label);

    expect(labels).toContain("Settings");
    expect(labels).toContain("People");
    expect(labels).toContain("Reports");
  });

  it("hides settings and people administration from an employee", () => {
    const items = getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE);
    const labels = items.map((item) => item.label);
    const attendance = items.find((item) => item.label === "Attendance");

    expect(labels).not.toContain("Settings");
    expect(labels).not.toContain("People");
    expect(labels).toContain("My Profile");
    expect(labels).toContain("My Work");
    expect(attendance?.children?.map((child) => child.label)).toEqual([
      "My Attendance",
      "Correction Requests",
    ]);
  });
});
