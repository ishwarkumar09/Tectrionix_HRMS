import { describe, expect, it } from "vitest";
import { flattenNavigation, getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  canShowAnonymousBreakdown,
  enpsScore,
  nextTicketNumber,
  renderTemplate,
  upcomingCelebrations,
} from "@/lib/experience-constants";
import { notificationHref } from "@/lib/notification-links";
import { recordLocalSignature, signatureProviderStatus } from "@/lib/esignature";
import { buildSimplePdf } from "@/lib/simple-pdf";

describe("phase 6 employee experience", () => {
  it("calculates eNPS and hides small anonymous groups", () => {
    expect(enpsScore([10, 9, 8, 6, 0])).toBe(0);
    expect(enpsScore([10, 10, 9])).toBe(100);
    expect(canShowAnonymousBreakdown(2, true)).toBe(false);
    expect(canShowAnonymousBreakdown(3, true)).toBe(true);
    expect(canShowAnonymousBreakdown(1, false)).toBe(true);
  });

  it("renders document templates and ticket numbers", () => {
    expect(
      renderTemplate("Hello {{firstName}} {{lastName}}", {
        firstName: "Priya",
        lastName: "Shah",
      }),
    ).toBe("Hello Priya Shah");
    expect(nextTicketNumber(0)).toBe("HD-0001");
    expect(buildSimplePdf("Letter", "Body").subarray(0, 8).toString()).toBe("%PDF-1.4");
  });

  it("lists upcoming birthdays without exposing full dates of birth in labels", () => {
    const events = upcomingCelebrations(
      [
        {
          id: "emp-1",
          firstName: "Priya",
          lastName: "Shah",
          joiningDate: "2024-12-25",
          dateOfBirth: "1994-12-24",
        },
      ],
      "2026-12-22",
    );
    expect(events.map((event) => event.kind)).toEqual(["Birthday", "Work anniversary"]);
    expect(events[0]?.dateLabel).toBe("12-24");
  });

  it("keeps experience permissions scoped by role", () => {
    expect(ROLE_PERMISSIONS.EMPLOYEE).toContain("helpdesk.create");
    expect(ROLE_PERMISSIONS.EMPLOYEE).not.toContain("helpdesk.manage");
    expect(ROLE_PERMISSIONS.EMPLOYEE).not.toContain("helpdesk.confidential");
    expect(ROLE_PERMISSIONS.HR).toContain("helpdesk.confidential");
    expect(ROLE_PERMISSIONS.VIEWER).toContain("announcements.read");
    expect(ROLE_PERMISSIONS.VIEWER).not.toContain("engagement.respond");
    const employeeNav = flattenNavigation(
      getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE),
    ).map((item) => item.href);
    expect(employeeNav).toContain("/experience/my-surveys");
    expect(employeeNav).not.toContain("/experience/surveys");
    expect(employeeNav).not.toContain("/helpdesk/tickets");
  });

  it("routes experience notifications and records a local acknowledgement", () => {
    expect(
      notificationHref({
        type: "recognition.received",
        entityType: "recognition",
        entityId: "rec-1",
      }),
    ).toBe("/experience/recognition");
    expect(
      notificationHref({
        type: "helpdesk.assigned",
        entityType: "helpdesk_ticket",
        entityId: "ticket-1",
      }),
    ).toBe("/helpdesk/tickets/ticket-1");
    expect(signatureProviderStatus().configured).toBe(false);
    expect(
      recordLocalSignature({ documentId: "doc-1", signerName: "Priya Shah" }).provider,
    ).toBe("local-acknowledgement");
  });
});
