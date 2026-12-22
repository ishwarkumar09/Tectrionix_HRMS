import { z } from "zod";
import {
  APPLICATION_STAGES,
  CLEARANCE_STATUSES,
  EXIT_KINDS,
  INTERVIEW_MODES,
  INTERVIEW_RECOMMENDATIONS,
  OFFER_STATUSES,
  ONBOARDING_OWNER_ROLES,
  ONBOARDING_TASK_STATUSES,
  POSTING_STATUSES,
  PROBATION_RECOMMENDATIONS,
  REQUISITION_STATUSES,
} from "@/lib/hiring-constants";
import { EMPLOYMENT_TYPES, WORK_LOCATIONS } from "@/lib/hrms-constants";

const optionalUuid = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.uuid().nullable());

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value));

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.");

export const requisitionWriteSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(120),
  departmentId: optionalUuid,
  designationId: optionalUuid,
  openings: z.coerce.number().int().min(1).max(50),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  workLocation: z.enum(WORK_LOCATIONS),
  reason: optionalText,
  hiringManagerId: optionalUuid,
  notes: optionalText,
});

export const requisitionStatusSchema = z.object({
  requisitionId: z.uuid(),
  status: z.enum(REQUISITION_STATUSES),
  notes: optionalText,
});

export const postingWriteSchema = z.object({
  requisitionId: z.uuid(),
  title: z.string().trim().min(2, "Title is required.").max(120),
  description: z.string().trim().min(10, "Description is required.").max(4000),
  closesOn: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(isoDate.nullable()),
});

export const postingStatusSchema = z.object({
  postingId: z.uuid(),
  status: z.enum(POSTING_STATUSES),
});

export const candidateWriteSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required.").max(80),
  lastName: z.string().trim().min(1, "Last name is required.").max(80),
  email: z.email("Enter a valid email.").trim().toLowerCase(),
  phone: optionalText,
  source: optionalText,
  notes: optionalText,
  postingId: optionalUuid,
});

export const applicationStageSchema = z.object({
  applicationId: z.uuid(),
  stage: z.enum(APPLICATION_STAGES),
  notes: optionalText,
});

export const interviewWriteSchema = z.object({
  applicationId: z.uuid(),
  interviewerEmployeeId: z.uuid(),
  scheduledAt: z.string().min(1, "Schedule is required."),
  mode: z.enum(INTERVIEW_MODES),
  location: optionalText,
});

export const interviewFeedbackSchema = z.object({
  interviewId: z.uuid(),
  recommendation: z.enum(INTERVIEW_RECOMMENDATIONS),
  rating: z.coerce.number().int().min(1).max(5),
  comments: optionalText,
});

export const offerWriteSchema = z.object({
  applicationId: z.uuid(),
  jobTitle: z.string().trim().min(2, "Job title is required.").max(120),
  joiningDate: isoDate,
  employmentType: z.enum(EMPLOYMENT_TYPES),
  probationMonths: z.coerce.number().int().min(0).max(24),
  compensationNote: optionalText,
});

export const offerStatusSchema = z.object({
  offerId: z.uuid(),
  status: z.enum(OFFER_STATUSES),
});

export const hireCandidateSchema = z.object({
  offerId: z.uuid(),
  workEmail: z.email("Enter a valid work email.").trim().toLowerCase(),
  joiningDate: isoDate,
  departmentId: optionalUuid,
  designationId: optionalUuid,
  managerId: optionalUuid,
  employmentType: z.enum(EMPLOYMENT_TYPES),
  workLocation: z.enum(WORK_LOCATIONS),
  probationEndDate: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(isoDate.nullable()),
});

export const onboardingTaskStatusSchema = z.object({
  taskId: z.uuid(),
  status: z.enum(ONBOARDING_TASK_STATUSES),
});

export const onboardingTemplateTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required.").max(160),
  ownerRole: z.enum(ONBOARDING_OWNER_ROLES),
  dueOffsetDays: z.coerce.number().int().min(0).max(90),
});

export const probationReviewSchema = z.object({
  employeeId: z.uuid(),
  reviewDate: isoDate,
  recommendation: z.enum(PROBATION_RECOMMENDATIONS),
  extendTo: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(isoDate.nullable()),
  notes: optionalText,
});

export const probationReviewDecisionSchema = z.object({
  reviewId: z.uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: optionalText,
});

export const exitRequestSchema = z.object({
  employeeId: optionalUuid,
  kind: z.enum(EXIT_KINDS),
  reason: z.string().trim().min(5, "Reason is required.").max(2000),
  lastWorkingDay: isoDate,
});

export const exitReviewSchema = z.object({
  exitRequestId: z.uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  note: optionalText,
});

export const clearanceUpdateSchema = z.object({
  itemId: z.uuid(),
  status: z.enum(CLEARANCE_STATUSES),
  notes: optionalText,
});

export const exitInterviewSchema = z.object({
  exitRequestId: z.uuid(),
  conductedOn: isoDate,
  wouldRecommend: z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : value === "yes")),
  reasonForLeaving: optionalText,
  feedback: optionalText,
});
