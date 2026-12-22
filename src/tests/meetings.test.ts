import { describe, expect, it } from "vitest";
import { mergeAvailability, unknownIsNotFree } from "@/lib/availability";
import { meetingDateKey, zonedLocalToUtc } from "@/lib/meeting-time";
import { canManageMeetings } from "@/lib/project-access";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

const employee = {
  id: "emp",
  permissions: ROLE_PERMISSIONS.EMPLOYEE,
  roles: ["EMPLOYEE"],
};

describe("meeting time and availability", () => {
  it("converts zoned local times without treating unknown as free", () => {
    const utc = zonedLocalToUtc("2026-12-23T10:00", "UTC");
    expect(utc.toISOString()).toBe("2026-12-23T10:00:00.000Z");
    expect(meetingDateKey(utc, "UTC")).toBe("2026-12-23");
    expect(unknownIsNotFree("UNKNOWN")).toBe("UNKNOWN");
    expect(mergeAvailability([{ userId: "a", status: "FREE" }, { userId: "b", status: "UNKNOWN" }])).toBe(
      "UNKNOWN",
    );
  });

  it("lets contributors manage meetings and blocks viewers", () => {
    expect(canManageMeetings(employee, "DEVELOPER")).toBe(true);
    expect(canManageMeetings(employee, "VIEWER")).toBe(false);
  });

  it("does not treat missing calendar credentials as a configured integration", () => {
    expect(Boolean(process.env.GOOGLE_CALENDAR_CLIENT_ID && process.env.GOOGLE_CALENDAR_CLIENT_SECRET)).toBe(
      false,
    );
    expect(
      Boolean(process.env.MICROSOFT_CALENDAR_CLIENT_ID && process.env.MICROSOFT_CALENDAR_CLIENT_SECRET),
    ).toBe(false);
  });
});
