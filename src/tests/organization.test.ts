import { describe, expect, it } from "vitest";
import {
  formatInOrganizationTimezone,
  isSupportedTimeZone,
  listSupportedTimeZones,
} from "@/lib/organization-format";
import { organizationSettingsSchema } from "@/lib/validators/organization";

describe("organization settings helpers", () => {
  it("accepts Asia/Kolkata and rejects an invalid timezone", () => {
    expect(isSupportedTimeZone("Asia/Kolkata")).toBe(true);
    expect(isSupportedTimeZone("Not/A_Zone")).toBe(false);
  });

  it("always includes Asia/Kolkata in the timezone list", () => {
    expect(listSupportedTimeZones()).toContain("Asia/Kolkata");
  });

  it("formats an instant in the organization timezone", () => {
    const formatted = formatInOrganizationTimezone(
      new Date("2026-12-21T00:00:00.000Z"),
      "Asia/Kolkata",
      { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
    );

    expect(formatted).toContain("05:30");
  });

  it("validates organization settings input", () => {
    const parsed = organizationSettingsSchema.safeParse({
      organizationName: "Tectrionix",
      timezone: "Asia/Kolkata",
      dateFormat: "dd MMM yyyy",
      weekStartsOn: "1",
    });

    expect(parsed.success).toBe(true);
  });
});
