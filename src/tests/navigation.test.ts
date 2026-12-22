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
    expect(labels).toContain("Hiring");
    expect(labels).toContain("Payroll");
    expect(labels).toContain("Performance and Development");
    expect(labels).toContain("Employee Experience");
    expect(labels).toContain("Automation");
  });

  it("hides settings and people administration from an employee", () => {
    const items = getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE);
    const labels = items.map((item) => item.label);
    const people = items.find((item) => item.label === "People");
    const attendance = items.find((item) => item.label === "Time and Attendance");
    const work = items.find((item) => item.label === "Work Management");

    expect(labels).not.toContain("Administration");
    expect(labels).not.toContain("Hiring");
    expect(labels).toContain("Automation");
    expect(people?.children?.map((child) => child.label)).toEqual([
      "My Profile",
      "My onboarding",
      "My exit",
    ]);
    expect(work?.children?.map((child) => child.label)).toEqual([
      "My Work",
      "Projects",
      "Messages",
      "Calendars",
      "Roadmap",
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
    const payroll = items.find((item) => item.label === "Payroll");
    expect(payroll?.children?.map((child) => child.label)).toEqual([
      "My compensation",
      "My benefits",
      "My payslips",
      "My expenses",
      "My travel",
    ]);
    const talent = items.find((item) => item.label === "Performance and Development");
    expect(talent?.children?.map((child) => child.label)).toEqual([
      "My reviews",
      "My goals",
      "My learning",
      "Courses",
      "My skills",
      "Career",
    ]);
    const experience = items.find((item) => item.label === "Employee Experience");
    expect(experience?.children?.map((child) => child.label)).toEqual([
      "Announcements",
      "My surveys",
      "Recognition",
      "Suggestions",
      "Polls",
      "Celebrations",
      "My tickets",
      "Knowledge base",
      "Company documents",
      "My documents",
    ]);
  });
});
