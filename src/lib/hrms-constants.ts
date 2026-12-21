export const EMPLOYMENT_TYPES = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
] as const;

export const EMPLOYMENT_STATUSES = [
  "ACTIVE",
  "ON_LEAVE",
  "INACTIVE",
  "TERMINATED",
] as const;

export const WORK_LOCATIONS = ["OFFICE", "REMOTE", "HYBRID", "OTHER"] as const;

export const EMPLOYEE_CODE_PATTERN = /^[A-Z0-9-]{3,20}$/;

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];
export type WorkLocation = (typeof WORK_LOCATIONS)[number];

export function isLoginAllowedStatus(status: EmploymentStatus) {
  return status === "ACTIVE" || status === "ON_LEAVE";
}

export function employeeDisplayName(employee: {
  firstName: string;
  lastName: string;
}) {
  return `${employee.firstName} ${employee.lastName}`.trim();
}
