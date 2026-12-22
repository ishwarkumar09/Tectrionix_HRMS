import { describe, expect, it } from "vitest";
import {
  canReadEmployeeDocuments,
  canViewFinancialEmployeeFields,
  canViewSensitiveEmployeeFields,
  maskAccountNumber,
  maskPan,
} from "@/lib/employee-field-access";
import { detectLifecycleChanges } from "@/services/employees/lifecycle";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import { isLoginAllowedStatus } from "@/lib/hrms-constants";
import { employeeWriteSchema } from "@/lib/validators/employees";
import { personalProfileSchema } from "@/lib/validators/employee-profile";

describe("core HR field access", () => {
  it("lets an employee view their own sensitive fields", () => {
    const user = { permissions: ROLE_PERMISSIONS.EMPLOYEE };
    expect(canViewSensitiveEmployeeFields(user, "emp", "emp")).toBe(true);
    expect(canViewFinancialEmployeeFields(user, "emp", "emp")).toBe(true);
  });

  it("hides another employee's financial fields from a manager", () => {
    const user = { permissions: ROLE_PERMISSIONS.MANAGER };
    expect(canViewFinancialEmployeeFields(user, "emp", "mgr")).toBe(false);
    expect(canViewSensitiveEmployeeFields(user, "emp", "mgr")).toBe(true);
  });

  it("lets HR view financial fields", () => {
    const user = { permissions: ROLE_PERMISSIONS.HR };
    expect(canViewFinancialEmployeeFields(user, "emp", "hr")).toBe(true);
  });

  it("restricts document reads to self or document managers", () => {
    const employee = { permissions: ROLE_PERMISSIONS.EMPLOYEE };
    const hr = { permissions: ROLE_PERMISSIONS.HR };
    expect(canReadEmployeeDocuments(employee, "other", "emp", true)).toBe(false);
    expect(canReadEmployeeDocuments(employee, "emp", "emp", true)).toBe(true);
    expect(canReadEmployeeDocuments(hr, "emp", "hr", true)).toBe(true);
  });
});

describe("sensitive masking", () => {
  it("masks account numbers and PAN values", () => {
    expect(maskAccountNumber("123456789012")).toBe("********9012");
    expect(maskPan("ABCDE1234F")).toBe("AB******4F");
  });
});

describe("employment lifecycle detection", () => {
  it("records department, manager, and resignation events", () => {
    const changes = detectLifecycleChanges({
      previous: {
        departmentId: "eng",
        designationId: "dev",
        managerId: "mgr",
        workLocation: "OFFICE",
        officeId: null,
        employmentStatus: "ACTIVE",
        employmentType: "FULL_TIME",
        jobGradeId: null,
      },
      next: {
        departmentId: "ops",
        designationId: "dev",
        managerId: "lead",
        workLocation: "OFFICE",
        officeId: null,
        employmentStatus: "RESIGNED",
        employmentType: "FULL_TIME",
        jobGradeId: null,
      },
      labels: {},
    });

    expect(changes.map((change) => change.eventType)).toEqual([
      "DEPARTMENT_TRANSFER",
      "MANAGER_CHANGE",
      "RESIGNATION",
    ]);
  });

  it("records office names and employment type changes", () => {
    const changes = detectLifecycleChanges({
      previous: {
        departmentId: "eng",
        designationId: "dev",
        managerId: "mgr",
        workLocation: "OFFICE",
        officeId: null,
        employmentStatus: "ACTIVE",
        employmentType: "FULL_TIME",
        jobGradeId: null,
      },
      next: {
        departmentId: "eng",
        designationId: "dev",
        managerId: "mgr",
        workLocation: "OFFICE",
        officeId: "hq",
        employmentStatus: "ACTIVE",
        employmentType: "CONTRACT",
        jobGradeId: null,
      },
      labels: {
        office: (id) => (id === "hq" ? "Head Office" : id),
      },
    });

    expect(changes).toEqual([
      {
        eventType: "LOCATION_CHANGE",
        fromValue: "Office",
        toValue: "Office · Head Office",
      },
      {
        eventType: "EMPLOYMENT_TYPE_CHANGE",
        fromValue: "Full time",
        toValue: "Contract",
      },
    ]);
  });

  it("treats reactivation as rejoining", () => {
    const changes = detectLifecycleChanges({
      previous: {
        departmentId: null,
        designationId: null,
        managerId: null,
        workLocation: "OFFICE",
        officeId: null,
        employmentStatus: "TERMINATED",
        employmentType: "FULL_TIME",
        jobGradeId: null,
      },
      next: {
        departmentId: null,
        designationId: null,
        managerId: null,
        workLocation: "OFFICE",
        officeId: null,
        employmentStatus: "ACTIVE",
        employmentType: "FULL_TIME",
        jobGradeId: null,
      },
      labels: {},
    });
    expect(changes[0]?.eventType).toBe("REJOINING");
  });
});

describe("employment status login gate", () => {
  it("blocks resigned employees from signing in", () => {
    expect(isLoginAllowedStatus("RESIGNED")).toBe(false);
    expect(isLoginAllowedStatus("ACTIVE")).toBe(true);
  });
});

describe("profile validation", () => {
  it("accepts optional personal fields", () => {
    const parsed = personalProfileSchema.safeParse({
      dateOfBirth: "",
      gender: "",
      personalEmail: "",
      addressLine1: "",
      addressLine2: "",
      city: "Ahmedabad",
      state: "",
      postalCode: "",
      country: "IN",
      nationality: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      emergencyContactRelation: "",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects an incomplete employee write payload", () => {
    expect(employeeWriteSchema.safeParse({ firstName: "Asha" }).success).toBe(
      false,
    );
  });
});
