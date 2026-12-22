import { describe, expect, it } from "vitest";
import { canViewEmployee, visibleEmployeeIds } from "@/lib/employee-access";
import { nextEmployeeCode } from "@/lib/employee-code";
import {
  collectTeamIds,
  wouldCreateManagerCycle,
} from "@/lib/manager-hierarchy";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import { employeeWriteSchema } from "@/lib/validators/employees";

const links = [
  { id: "ceo", managerId: null },
  { id: "mgr", managerId: "ceo" },
  { id: "emp", managerId: "mgr" },
  { id: "peer", managerId: "ceo" },
];

describe("employee codes", () => {
  it("generates the next unique EMP code", () => {
    expect(nextEmployeeCode(["EMP-0001", "EMP-0007", "TEMP"])).toBe("EMP-0008");
  });
});

describe("manager hierarchy", () => {
  it("detects self-management and ancestor cycles", () => {
    expect(wouldCreateManagerCycle("mgr", "mgr", links)).toBe(true);
    expect(wouldCreateManagerCycle("ceo", "emp", links)).toBe(true);
    expect(wouldCreateManagerCycle("emp", "peer", links)).toBe(false);
  });

  it("collects a manager and all reports", () => {
    expect([...collectTeamIds("mgr", links)].sort()).toEqual(["emp", "mgr"]);
  });
});

describe("employee access scope", () => {
  it("lets HR see every employee", () => {
    const hr = {
      permissions: ROLE_PERMISSIONS.HR,
    };
    expect(visibleEmployeeIds(hr, "mgr", links)).toBeNull();
    expect(canViewEmployee(hr, "peer", "mgr", links)).toBe(true);
  });

  it("limits a manager to their team", () => {
    const manager = {
      permissions: ROLE_PERMISSIONS.MANAGER,
    };
    expect(canViewEmployee(manager, "emp", "mgr", links)).toBe(true);
    expect(canViewEmployee(manager, "peer", "mgr", links)).toBe(false);
  });

  it("limits an employee to their own record", () => {
    const employee = {
      permissions: ROLE_PERMISSIONS.EMPLOYEE,
    };
    expect(canViewEmployee(employee, "emp", "emp", links)).toBe(true);
    expect(canViewEmployee(employee, "mgr", "emp", links)).toBe(false);
  });
});

describe("employee validation", () => {
  it("accepts a complete employee payload", () => {
    const parsed = employeeWriteSchema.safeParse({
      firstName: "Asha",
      lastName: "Rao",
      workEmail: "asha.rao@tectrionix.local",
      phone: "",
      employeeCode: "",
      departmentId: "",
      designationId: "",
      managerId: "",
      secondaryManagerId: "",
      joiningDate: "2026-01-15",
      confirmationDate: "",
      probationEndDate: "",
      employmentType: "FULL_TIME",
      employmentStatus: "ACTIVE",
      workLocation: "HYBRID",
      legalEntityId: "",
      officeId: "",
      businessUnitId: "",
      costCenterId: "",
      jobGradeId: "",
      jobLevelId: "",
    });

    expect(parsed.success).toBe(true);
  });
});
