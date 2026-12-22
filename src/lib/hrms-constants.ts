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
  "RESIGNED",
  "TERMINATED",
] as const;

export const LIFECYCLE_EVENT_TYPES = [
  "JOINING",
  "PROBATION",
  "CONFIRMATION",
  "PROMOTION",
  "DEPARTMENT_TRANSFER",
  "DESIGNATION_CHANGE",
  "MANAGER_CHANGE",
  "LOCATION_CHANGE",
  "EMPLOYMENT_TYPE_CHANGE",
  "STATUS_CHANGE",
  "RESIGNATION",
  "TERMINATION",
  "REJOINING",
] as const;

export const DOCUMENT_CATEGORIES = [
  "EMPLOYMENT_CONTRACT",
  "OFFER_LETTER",
  "IDENTITY",
  "EDUCATION",
  "EXPERIENCE",
  "TAX",
  "POLICY",
  "OTHER",
] as const;

export const GENDER_OPTIONS = [
  "FEMALE",
  "MALE",
  "NON_BINARY",
  "PREFER_NOT_TO_SAY",
] as const;

export const PROFILE_CORRECTION_FIELDS = [
  "firstName",
  "lastName",
  "phone",
  "personalEmail",
  "dateOfBirth",
  "address",
] as const;

export const PROFILE_CORRECTION_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
] as const;

export const WORK_LOCATIONS = ["OFFICE", "REMOTE", "HYBRID", "OTHER"] as const;

export const EMPLOYEE_CODE_PATTERN = /^[A-Z0-9-]{3,20}$/;

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];
export type WorkLocation = (typeof WORK_LOCATIONS)[number];
export type LifecycleEventType = (typeof LIFECYCLE_EVENT_TYPES)[number];
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
export type GenderOption = (typeof GENDER_OPTIONS)[number];
export type ProfileCorrectionField = (typeof PROFILE_CORRECTION_FIELDS)[number];
export type ProfileCorrectionStatus =
  (typeof PROFILE_CORRECTION_STATUSES)[number];

export function isLoginAllowedStatus(status: EmploymentStatus) {
  return status === "ACTIVE" || status === "ON_LEAVE";
}

export function isInactiveEmploymentStatus(status: string) {
  return (
    status === "INACTIVE" || status === "RESIGNED" || status === "TERMINATED"
  );
}

export function employeeDisplayName(employee: {
  firstName: string;
  lastName: string;
}) {
  return `${employee.firstName} ${employee.lastName}`.trim();
}
