import { describe, expect, it } from "vitest";
import { flattenNavigation, getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  addMoney,
  formatMoney,
  moneyToPaise,
  percentOfMoney,
  subtractMoney,
} from "@/lib/money";
import {
  datesOverlap,
  inclusiveDayCount,
  periodBounds,
} from "@/lib/payroll-constants";
import {
  calculateLopAmount,
  calculateStatutoryLines,
  summarizePayroll,
} from "@/services/payroll/calculate";

describe("phase 4 payroll and finance", () => {
  it("keeps money math in integer paise", () => {
    expect(moneyToPaise("10.50")).toBe(1050);
    expect(addMoney("10.50", "0.50")).toBe("11.00");
    expect(subtractMoney("11.00", "0.50")).toBe("10.50");
    expect(percentOfMoney("10000.00", "12")).toBe("1200.00");
    expect(formatMoney("1250.5")).toContain("1,250.50");
  });

  it("builds calendar bounds and unpaid-leave overlap", () => {
    expect(periodBounds(2026, 2)).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
      days: 28,
    });
    expect(inclusiveDayCount("2026-12-01", "2026-12-31")).toBe(31);
    expect(datesOverlap("2026-12-28", "2027-01-03", "2026-12-01", "2026-12-31")).toBe(true);
  });

  it("applies only configured statutory rates and unpaid leave", () => {
    const statutory = calculateStatutoryLines(
      [
        {
          code: "BASIC",
          name: "Basic",
          kind: "EARNING",
          amount: "20000.00",
          sortOrder: 1,
        },
      ],
      "40000.00",
      [
        {
          code: "PF",
          name: "Provident fund",
          config: {
            method: "PERCENT_OF_COMPONENT",
            componentCode: "BASIC",
            employeePercent: "10",
            employerPercent: "10",
            wageCeiling: "15000.00",
          },
        },
      ],
    );
    expect(statutory.find((line) => line.code === "PF")?.amount).toBe("1500.00");
    expect(statutory.find((line) => line.code === "PF_ER")?.kind).toBe("EMPLOYER");
    expect(calculateLopAmount("31000.00", 1, 31)).toBe("1000.00");

    const summary = summarizePayroll({
      monthlyGross: "40000.00",
      components: [
        {
          code: "BASIC",
          name: "Basic",
          kind: "EARNING",
          calcType: "FIXED",
          amount: "20000.00",
          percent: null,
          baseComponentCode: null,
          sortOrder: 1,
        },
        {
          code: "HRA",
          name: "HRA",
          kind: "EARNING",
          calcType: "PERCENT_OF",
          amount: null,
          percent: "50",
          baseComponentCode: "BASIC",
          sortOrder: 2,
        },
      ],
      statutoryRules: [
        {
          code: "PF",
          name: "Provident fund",
          config: {
            method: "PERCENT_OF_COMPONENT",
            componentCode: "BASIC",
            employeePercent: "10",
          },
        },
      ],
      benefits: [
        {
          name: "Health",
          employeeContribution: "500.00",
          employerContribution: "500.00",
        },
      ],
      reimbursements: [{ title: "Taxi", amount: "250.00" }],
      lopDays: 0,
      periodDays: 31,
    });

    expect(summary.grossAmount).toBe("30000.00");
    expect(summary.deductionAmount).toBe("2500.00");
    expect(summary.reimbursementAmount).toBe("250.00");
    expect(summary.netAmount).toBe("27750.00");
  });

  it("shows payroll self-service to employees and administration to HR", () => {
    const employee = flattenNavigation(
      getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE),
    ).map((item) => item.href);
    const manager = flattenNavigation(
      getVisibleNavigation(ROLE_PERMISSIONS.MANAGER),
    ).map((item) => item.href);
    const hr = flattenNavigation(getVisibleNavigation(ROLE_PERMISSIONS.HR)).map(
      (item) => item.href,
    );

    expect(employee).toContain("/payroll/my-compensation");
    expect(employee).toContain("/payroll/my-payslips");
    expect(employee).not.toContain("/payroll/compensation");
    expect(employee).not.toContain("/payroll/periods");
    expect(manager).toContain("/payroll/expenses");
    expect(manager).not.toContain("/payroll/statutory");
    expect(hr).toContain("/payroll/compensation");
    expect(hr).toContain("/payroll/reports");
    expect(ROLE_PERMISSIONS.MANAGER).not.toContain("compensation.manage");
    expect(ROLE_PERMISSIONS.EMPLOYEE).not.toContain("payroll.read");
    expect(ROLE_PERMISSIONS.VIEWER).not.toContain("payroll.read_self");
  });
});
