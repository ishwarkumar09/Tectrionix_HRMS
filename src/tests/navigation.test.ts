import { describe, expect, it } from "vitest";
import { getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

describe("role-aware navigation", () => {
  it("shows settings and people administration to a super admin", () => {
    const items = getVisibleNavigation(ROLE_PERMISSIONS.SUPER_ADMIN);
    const labels = items.map((item) => item.label);

    expect(labels).toContain("Administration");
    expect(labels).toContain("People");
    expect(labels).toContain("Analytics");
  });

  it("hides settings and people administration from an employee", () => {
    const items = getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE);
    const labels = items.map((item) => item.label);
    const people = items.find((item) => item.label === "People");
    const attendance = items.find((item) => item.label === "Time and Attendance");
    const work = items.find((item) => item.label === "Work Management");

    expect(labels).not.toContain("Administration");
    expect(people?.children?.map((child) => child.label)).toEqual(["My Profile"]);
    expect(work?.children?.map((child) => child.label)).toEqual([
      "My Work",
      "Projects",
      "Time Tracking",
      "Timesheets",
    ]);
    expect(attendance?.children?.map((child) => child.label)).toEqual([
      "My Attendance",
      "Correction Requests",
      "Shifts",
      "Roster",
      "Shift Requests",
      "Overtime",
    ]);
    const leave = items.find((item) => item.label === "Leave");
    expect(leave?.children?.map((child) => child.label)).toEqual([
      "My Leave",
      "Leave Calendar",
      "Holidays",
    ]);
  });
});
