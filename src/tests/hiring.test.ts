import { describe, expect, it } from "vitest";
import {
  addMonths,
  canAdvanceApplicationStage,
  hiringStatusLabel,
} from "@/lib/hiring-constants";
import { flattenNavigation, getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

describe("phase 3 hiring and lifecycle rules", () => {
  it("allows only the next pipeline stages", () => {
    expect(canAdvanceApplicationStage("APPLIED", "SCREENING")).toBe(true);
    expect(canAdvanceApplicationStage("APPLIED", "OFFER")).toBe(false);
    expect(canAdvanceApplicationStage("INTERVIEW", "OFFER")).toBe(true);
    expect(canAdvanceApplicationStage("OFFER", "HIRED")).toBe(true);
    expect(canAdvanceApplicationStage("HIRED", "OFFER")).toBe(false);
  });

  it("adds probation months from the joining date", () => {
    expect(addMonths("2026-12-22", 3)).toBe("2027-03-22");
  });

  it("keeps HR and IT owner labels uppercase", () => {
    expect(hiringStatusLabel("HR")).toBe("HR");
    expect(hiringStatusLabel("IT")).toBe("IT");
    expect(hiringStatusLabel("PENDING_HR")).toBe("Pending HR");
  });

  it("shows hiring administration to HR and hides it from employees", () => {
    const hr = flattenNavigation(getVisibleNavigation(ROLE_PERMISSIONS.HR)).map(
      (item) => item.href,
    );
    const employee = flattenNavigation(
      getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE),
    ).map((item) => item.href);
    const manager = flattenNavigation(
      getVisibleNavigation(ROLE_PERMISSIONS.MANAGER),
    ).map((item) => item.href);

    expect(hr).toContain("/hiring/candidates");
    expect(hr).toContain("/hiring/offers");
    expect(employee).not.toContain("/hiring/candidates");
    expect(employee).toContain("/people/my-onboarding");
    expect(manager).toContain("/hiring/interviews");
    expect(manager).toContain("/people/probation");
    expect(manager).toContain("/hiring/offers");
    expect(ROLE_PERMISSIONS.MANAGER).not.toContain("hiring.manage");
  });

  it("keeps hiring permissions off the employee catalog", () => {
    expect(ROLE_PERMISSIONS.EMPLOYEE).not.toContain("hiring.manage");
    expect(ROLE_PERMISSIONS.HR).toContain("onboarding.manage");
    expect(ROLE_PERMISSIONS.MANAGER).toContain("lifecycle.approve");
    expect(ROLE_PERMISSIONS.TEAM_LEAD).toContain("hiring.interview");
  });
});
