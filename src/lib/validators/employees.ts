import { z } from "zod";
import { isValidEmployeeCode, normalizeEmployeeCode } from "@/lib/employee-code";
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  WORK_LOCATIONS,
} from "@/lib/hrms-constants";

const optionalDate = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable());

const optionalUuid = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.uuid().nullable());

const optionalText = z
  .string()
  .trim()
  .max(40)
  .transform((value) => (value.length === 0 ? null : value));

export const employeeWriteSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required.").max(80),
  lastName: z.string().trim().min(1, "Last name is required.").max(80),
  workEmail: z.email("Enter a valid work email.").trim().toLowerCase(),
  phone: optionalText,
  employeeCode: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? "" : normalizeEmployeeCode(value)))
    .refine(
      (value) => value.length === 0 || isValidEmployeeCode(value),
      "Employee code must be 3-20 characters using letters, numbers, or hyphens.",
    ),
  departmentId: optionalUuid,
  designationId: optionalUuid,
  managerId: optionalUuid,
  secondaryManagerId: optionalUuid,
  joiningDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid joining date."),
  confirmationDate: optionalDate,
  probationEndDate: optionalDate,
  employmentType: z.enum(EMPLOYMENT_TYPES),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES),
  workLocation: z.enum(WORK_LOCATIONS),
  legalEntityId: optionalUuid,
  officeId: optionalUuid,
  businessUnitId: optionalUuid,
  costCenterId: optionalUuid,
  jobGradeId: optionalUuid,
  jobLevelId: optionalUuid,
});

export type EmployeeWriteInput = z.infer<typeof employeeWriteSchema>;

export const employeeSelfUpdateSchema = z.object({
  phone: optionalText,
});

export const employeeListQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(""),
  departmentId: z.string().uuid().optional(),
  designationId: z.string().uuid().optional(),
  managerId: z.string().uuid().optional(),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  workLocation: z.enum(WORK_LOCATIONS).optional(),
  officeId: z.string().uuid().optional(),
  joinedFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  joinedTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
});

export const departmentWriteSchema = z.object({
  name: z.string().trim().min(2, "Department name is required.").max(80),
  description: z
    .string()
    .trim()
    .max(240)
    .transform((value) => (value.length === 0 ? null : value)),
  headEmployeeId: optionalUuid,
  parentDepartmentId: optionalUuid,
});

export const designationWriteSchema = z.object({
  name: z.string().trim().min(2, "Designation name is required.").max(80),
  departmentId: optionalUuid,
  description: z
    .string()
    .trim()
    .max(240)
    .transform((value) => (value.length === 0 ? null : value)),
});

export const roleAssignmentSchema = z.object({
  employeeId: z.uuid(),
  roles: z.array(z.string()).min(1, "Assign at least one role."),
});

export type EmployeeWriteInput = z.infer<typeof employeeWriteSchema>;
