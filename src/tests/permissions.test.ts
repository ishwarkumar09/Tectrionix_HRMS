import { describe, expect, it } from "vitest";
import { hasAnyPermission, hasPermission } from "@/lib/permission-check";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

describe("permission helpers", () => {
  it("grants Super Admin every seeded permission", () => {
    const user = { permissions: ROLE_PERMISSIONS.SUPER_ADMIN };
    expect(hasPermission(user, "settings.manage")).toBe(true);
    expect(hasPermission(user, "sprints.manage")).toBe(true);
  });

  it("denies employees administrative settings access", () => {
    const user = { permissions: ROLE_PERMISSIONS.EMPLOYEE };
    expect(hasPermission(user, "settings.manage")).toBe(false);
    expect(hasPermission(user, "issues.update")).toBe(true);
  });

  it("rejects missing users", () => {
    expect(hasPermission(null, "users.read")).toBe(false);
    expect(hasAnyPermission(null, ["users.read", "projects.read"])).toBe(false);
  });
});
