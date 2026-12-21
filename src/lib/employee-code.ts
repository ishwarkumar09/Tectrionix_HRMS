import { EMPLOYEE_CODE_PATTERN } from "@/lib/hrms-constants";

const CODE_PREFIX = "EMP-";

export function normalizeEmployeeCode(value: string) {
  return value.trim().toUpperCase();
}

export function isValidEmployeeCode(value: string) {
  return EMPLOYEE_CODE_PATTERN.test(normalizeEmployeeCode(value));
}

export function nextEmployeeCode(existingCodes: readonly string[]) {
  let max = 0;

  for (const code of existingCodes) {
    const match = /^EMP-(\d+)$/.exec(normalizeEmployeeCode(code));
    if (!match) {
      continue;
    }
    max = Math.max(max, Number(match[1]));
  }

  return `${CODE_PREFIX}${String(max + 1).padStart(4, "0")}`;
}
