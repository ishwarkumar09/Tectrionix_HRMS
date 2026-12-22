import { describe, expect, it } from "vitest";
import { flattenNavigation, getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import { consumeRateLimit } from "@/lib/rate-limit";
import { sanitizeLogText, safeErrorMessage } from "@/lib/safe-log";
import { contentSecurityPolicy, productionSecurityHeaders, SECURITY_HEADERS } from "@/lib/security-headers";
import { organizationSettingsSchema } from "@/lib/validators/organization";

describe("enterprise readiness helpers", () => {
  it("redacts secrets, emails, and long numbers from log text", () => {
    const sanitized = sanitizeLogText(
      "password=secret token=abc user@example.com account 123456789012",
    );
    expect(sanitized).toContain("[redacted]");
    expect(sanitized).toContain("[redacted-email]");
    expect(sanitized).toContain("[redacted-number]");
    expect(sanitized).not.toContain("user@example.com");
    expect(sanitized).not.toContain("123456789012");
  });

  it("returns a safe message for unknown errors", () => {
    expect(safeErrorMessage("boom")).toBe("Unexpected error");
    expect(safeErrorMessage(new Error("token leaked"))).toContain("[redacted]");
  });

  it("builds a content security policy without eval in production", () => {
    expect(contentSecurityPolicy(true)).toContain("'unsafe-eval'");
    expect(contentSecurityPolicy(false)).not.toContain("'unsafe-eval'");
    expect(contentSecurityPolicy(false)).toContain("frame-ancestors 'none'");
    expect(SECURITY_HEADERS.map((header) => header.key)).toContain("X-Frame-Options");
    expect(productionSecurityHeaders(true).some((header) => header.key === "Strict-Transport-Security")).toBe(true);
    expect(productionSecurityHeaders(false).some((header) => header.key === "Strict-Transport-Security")).toBe(false);
  });

  it("accepts retention days on organization settings", () => {
    const parsed = organizationSettingsSchema.safeParse({
      organizationName: "Tectrionix",
      timezone: "Asia/Kolkata",
      dateFormat: "dd MMM yyyy",
      weekStartsOn: "1",
      auditRetentionDays: "2555",
      documentRetentionDays: "2555",
    });
    expect(parsed.success).toBe(true);
    expect(
      organizationSettingsSchema.safeParse({
        organizationName: "Tectrionix",
        timezone: "Asia/Kolkata",
        dateFormat: "dd MMM yyyy",
        weekStartsOn: "1",
        auditRetentionDays: "10",
      }).success,
    ).toBe(false);
  });

  it("shows audit and system pages to HR and hides administration from employees", () => {
    const hr = flattenNavigation(getVisibleNavigation(ROLE_PERMISSIONS.HR)).map((item) => item.href);
    const employee = flattenNavigation(getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE)).map(
      (item) => item.href,
    );
    expect(hr).toContain("/settings/audit");
    expect(hr).toContain("/settings/system");
    expect(hr).toContain("/settings/sessions");
    expect(hr).not.toContain("/settings");
    expect(employee).not.toContain("/settings/audit");
    expect(employee).not.toContain("/settings/system");
    expect(employee).not.toContain("/settings/sessions");
  });

  it("rate-limits repeated sensitive requests", () => {
    const key = `readiness-${Date.now()}`;
    expect(consumeRateLimit(key, 1, 60_000).allowed).toBe(true);
    expect(consumeRateLimit(key, 1, 60_000).allowed).toBe(false);
  });
});
