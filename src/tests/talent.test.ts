import { describe, expect, it } from "vitest";
import { flattenNavigation, getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  averageProgress,
  keyResultProgress,
  nextReviewStatus,
} from "@/lib/talent-constants";
import { notificationHref } from "@/lib/notification-links";

describe("phase 5 talent management", () => {
  it("calculates key result and average progress without using attendance", () => {
    expect(keyResultProgress("25", "50")).toBe("50.00");
    expect(keyResultProgress("80", "40")).toBe("100.00");
    expect(averageProgress(["50.00", "100.00"])).toBe("75.00");
  });

  it("advances the configured review workflow", () => {
    expect(
      nextReviewStatus({
        current: "SELF_REVIEW",
        includeSelf: true,
        includeManager: true,
        pendingAdditional: 0,
      }),
    ).toBe("MANAGER_REVIEW");
    expect(
      nextReviewStatus({
        current: "MANAGER_REVIEW",
        includeSelf: true,
        includeManager: true,
        pendingAdditional: 2,
      }),
    ).toBe("ADDITIONAL_REVIEW");
    expect(
      nextReviewStatus({
        current: "ADDITIONAL_REVIEW",
        includeSelf: true,
        includeManager: true,
        pendingAdditional: 0,
      }),
    ).toBe("HR_REVIEW");
  });

  it("keeps talent permissions scoped by role", () => {
    expect(ROLE_PERMISSIONS.EMPLOYEE).toContain("performance.read_self");
    expect(ROLE_PERMISSIONS.EMPLOYEE).not.toContain("performance.manage");
    expect(ROLE_PERMISSIONS.MANAGER).toContain("performance.review");
    expect(ROLE_PERMISSIONS.MANAGER).not.toContain("goals.manage");
    expect(ROLE_PERMISSIONS.HR).toContain("succession.manage");
    expect(ROLE_PERMISSIONS.VIEWER).not.toContain("learning.read_self");
    const employeeNav = flattenNavigation(
      getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE),
    ).map((item) => item.href);
    expect(employeeNav).toContain("/talent/my-reviews");
    expect(employeeNav).not.toContain("/talent/templates");
  });

  it("routes talent notifications to review, goal, and learning pages", () => {
    expect(
      notificationHref({
        type: "performance.opened",
        entityType: "performance_review",
        entityId: "review-1",
      }),
    ).toBe("/talent/reviews/review-1");
    expect(
      notificationHref({
        type: "goals.submitted",
        entityType: "objective",
        entityId: "goal-1",
      }),
    ).toBe("/talent/goals/goal-1");
    expect(
      notificationHref({
        type: "learning.assigned",
        entityType: "course_enrollment",
        entityId: "enroll-1",
      }),
    ).toBe("/talent/my-learning");
  });
});
