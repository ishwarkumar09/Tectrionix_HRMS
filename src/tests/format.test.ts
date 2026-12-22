import { describe, expect, it } from "vitest";
import { formatDate, formatDatesInText, formatDays, formatDurationMinutes, formatMonth, formatNumber, initials } from "@/lib/format";
import { accountStatusLabel, checkInSourceLabel, employmentStatusLabel, issuePriorityLabel } from "@/lib/status-labels";
import { projectIssueHref, searchParamsRecordToString } from "@/lib/project-issue-href";
import { readTablePreference } from "@/lib/table-preferences";

describe("display formatting", () => {
  it("formats dates with the organization pattern", () => {
    expect(formatDate("2026-12-21", "dd MMM yyyy")).toBe("21 Dec 2026");
    expect(formatDate("2026-12-21", "yyyy-MM-dd")).toBe("2026-12-21");
    expect(formatDate(null)).toBe("Not available");
    expect(formatDatesInText("Due on 2026-12-21.", "dd MMM yyyy")).toBe("Due on 21 Dec 2026.");
  });

  it("formats durations and numbers", () => {
    expect(formatDurationMinutes(75)).toBe("1 hr 15 min");
    expect(formatNumber(1200)).toBe("1,200");
    expect(initials("Super Admin")).toBe("SA");
  });

  it("humanizes status labels", () => {
    expect(employmentStatusLabel("ON_LEAVE")).toBe("On leave");
    expect(issuePriorityLabel("URGENT")).toBe("Urgent");
    expect(accountStatusLabel("ACTIVE")).toBe("Active");
    expect(checkInSourceLabel("WEB")).toBe("Web");
    expect(formatDays(1)).toBe("1 day");
    expect(formatDays(2)).toBe("2 days");
    expect(formatMonth("2026-12")).toBe("Dec 2026");
  });

  it("returns null when table preferences are unavailable on the server", () => {
    expect(readTablePreference("employees")).toBeNull();
  });

  it("keeps project filters when opening an issue", () => {
    const current = searchParamsRecordToString({
      priority: "HIGH",
      q: "board",
      issue: "old-issue",
    });
    expect(projectIssueHref("project-1", "issue-2", current)).toBe(
      "/projects/project-1?priority=HIGH&q=board&issue=issue-2",
    );
  });
});
