import {
  addMoney,
  minMoney,
  moneyToPaise,
  multiplyMoney,
  paiseToMoney,
  percentOfMoney,
  subtractMoney,
} from "@/lib/money";
import type { StatutoryRuleConfig } from "@/db/schema/payroll";

export type PayrollComponentInput = {
  code: string;
  name: string;
  kind: "EARNING" | "DEDUCTION";
  calcType: "FIXED" | "PERCENT_OF";
  amount: string | null;
  percent: string | null;
  baseComponentCode: string | null;
  sortOrder: number;
};

export type PayrollLine = {
  code: string;
  name: string;
  kind: "EARNING" | "DEDUCTION" | "REIMBURSEMENT" | "EMPLOYER";
  amount: string;
  sortOrder: number;
};

export type StatutoryRuleInput = {
  code: string;
  name: string;
  config: StatutoryRuleConfig;
};

export type BenefitDeductionInput = {
  name: string;
  employeeContribution: string;
  employerContribution: string;
};

export function calculateComponentLines(
  monthlyGross: string,
  components: PayrollComponentInput[],
): PayrollLine[] {
  if (components.length === 0) {
    return [
      {
        code: "GROSS",
        name: "Gross pay",
        kind: "EARNING",
        amount: monthlyGross,
        sortOrder: 1,
      },
    ];
  }

  const amounts = new Map<string, string>();
  const lines: PayrollLine[] = [];
  const ordered = [...components].sort((a, b) => a.sortOrder - b.sortOrder);

  for (const component of ordered) {
    let amount = "0.00";
    if (component.calcType === "FIXED") {
      amount = component.amount ?? "0.00";
    } else {
      const base =
        component.baseComponentCode === "GROSS"
          ? monthlyGross
          : (amounts.get(component.baseComponentCode ?? "") ?? monthlyGross);
      amount = percentOfMoney(base, component.percent ?? "0");
    }
    amounts.set(component.code, amount);
    lines.push({
      code: component.code,
      name: component.name,
      kind: component.kind,
      amount,
      sortOrder: component.sortOrder,
    });
  }

  return lines;
}

export function calculateStatutoryLines(
  lines: PayrollLine[],
  monthlyGross: string,
  rules: StatutoryRuleInput[],
): PayrollLine[] {
  const earnings = new Map(
    lines.filter((line) => line.kind === "EARNING").map((line) => [line.code, line.amount]),
  );
  const result: PayrollLine[] = [];

  rules.forEach((rule, index) => {
    const config = rule.config;
    let base = monthlyGross;
    if (config.method === "PERCENT_OF_COMPONENT") {
      base = earnings.get(config.componentCode ?? "") ?? "0.00";
    }
    if (config.wageCeiling) {
      base = minMoney(base, config.wageCeiling);
    }

    const employeeAmount =
      config.method === "FIXED"
        ? (config.fixedAmount ?? "0.00")
        : percentOfMoney(base, config.employeePercent ?? "0");
    result.push({
      code: rule.code,
      name: rule.name,
      kind: "DEDUCTION",
      amount: employeeAmount,
      sortOrder: 100 + index,
    });

    if (config.employerPercent && config.method !== "FIXED") {
      result.push({
        code: `${rule.code}_ER`,
        name: `${rule.name} employer`,
        kind: "EMPLOYER",
        amount: percentOfMoney(base, config.employerPercent),
        sortOrder: 150 + index,
      });
    }
  });

  return result;
}

export function calculateLopAmount(monthlyGross: string, lopDays: number, periodDays: number) {
  if (lopDays <= 0 || periodDays <= 0) {
    return "0.00";
  }
  return multiplyMoney(monthlyGross, lopDays / periodDays);
}

export function summarizePayroll(input: {
  monthlyGross: string;
  components: PayrollComponentInput[];
  statutoryRules: StatutoryRuleInput[];
  benefits: BenefitDeductionInput[];
  reimbursements: Array<{ title: string; amount: string }>;
  lopDays: number;
  periodDays: number;
}) {
  const componentLines = calculateComponentLines(input.monthlyGross, input.components);
  const statutoryLines = calculateStatutoryLines(
    componentLines,
    input.monthlyGross,
    input.statutoryRules,
  );
  const benefitLines: PayrollLine[] = input.benefits.flatMap((benefit, index) => [
    {
      code: `BEN_${index + 1}`,
      name: benefit.name,
      kind: "DEDUCTION" as const,
      amount: benefit.employeeContribution,
      sortOrder: 200 + index,
    },
    {
      code: `BEN_${index + 1}_ER`,
      name: `${benefit.name} employer`,
      kind: "EMPLOYER" as const,
      amount: benefit.employerContribution,
      sortOrder: 220 + index,
    },
  ]);
  const lopAmount = calculateLopAmount(input.monthlyGross, input.lopDays, input.periodDays);
  const lopLines: PayrollLine[] =
    moneyToPaise(lopAmount) > 0
      ? [
          {
            code: "LOP",
            name: "Unpaid leave",
            kind: "DEDUCTION",
            amount: lopAmount,
            sortOrder: 90,
          },
        ]
      : [];
  const reimbursementLines: PayrollLine[] = input.reimbursements.map((item, index) => ({
    code: `EXP_${index + 1}`,
    name: item.title,
    kind: "REIMBURSEMENT",
    amount: item.amount,
    sortOrder: 300 + index,
  }));

  const lines = [
    ...componentLines,
    ...lopLines,
    ...statutoryLines,
    ...benefitLines,
    ...reimbursementLines,
  ];

  const grossAmount = componentLines
    .filter((line) => line.kind === "EARNING")
    .reduce((sum, line) => addMoney(sum, line.amount), "0.00");
  const deductionAmount = lines
    .filter((line) => line.kind === "DEDUCTION")
    .reduce((sum, line) => addMoney(sum, line.amount), "0.00");
  const reimbursementAmount = reimbursementLines.reduce(
    (sum, line) => addMoney(sum, line.amount),
    "0.00",
  );
  const netAmount = subtractMoney(addMoney(grossAmount, reimbursementAmount), deductionAmount);

  return {
    lines,
    grossAmount,
    deductionAmount,
    reimbursementAmount,
    netAmount: moneyToPaise(netAmount) < 0 ? "0.00" : netAmount,
    lopDays: paiseToMoney(Math.round(input.lopDays * 100)).replace(/\.00$/, ".00"),
  };
}
