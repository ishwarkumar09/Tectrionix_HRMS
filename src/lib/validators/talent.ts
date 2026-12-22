import { z } from "zod";
import {
  COURSE_DELIVERIES,
  CRITICAL_ROLE_RISKS,
  OBJECTIVE_LEVELS,
  OBJECTIVE_PERIODS,
  OBJECTIVE_VISIBILITIES,
  PERFORMANCE_CYCLE_KINDS,
  REVIEW_QUESTION_KINDS,
  REVIEWER_KINDS,
  SUCCESSION_READINESS,
} from "@/lib/talent-constants";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value));

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.");

const optionalDate = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(isoDate.nullable());

export const reviewTemplateWriteSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  description: optionalText,
  ratingScaleMax: z.coerce.number().int().min(3).max(10),
  includeSelf: z.boolean(),
  includeManager: z.boolean(),
  includePeer: z.boolean(),
  includeUpward: z.boolean(),
});

export const reviewQuestionWriteSchema = z.object({
  templateId: z.uuid(),
  prompt: z.string().trim().min(3, "Question is required.").max(400),
  kind: z.enum(REVIEW_QUESTION_KINDS),
  sortOrder: z.coerce.number().int().min(1).max(100),
});

export const performanceCycleWriteSchema = z
  .object({
    name: z.string().trim().min(2, "Name is required.").max(120),
    kind: z.enum(PERFORMANCE_CYCLE_KINDS),
    templateId: z.uuid(),
    startDate: isoDate,
    endDate: isoDate,
  })
  .refine((value) => value.endDate >= value.startDate, "End date must be on or after the start date.");

export const reviewResponseWriteSchema = z.object({
  reviewId: z.uuid(),
  questionId: z.uuid(),
  rating: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(1).max(10).nullable()),
  comment: optionalText,
});

export const reviewNarrativeSchema = z.object({
  reviewId: z.uuid(),
  strengths: optionalText,
  improvements: optionalText,
  achievements: optionalText,
  developmentNotes: optionalText,
  managerFeedback: optionalText,
  employeeComments: optionalText,
  hrNotes: optionalText,
  overallRating: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(1).max(10).nullable()),
});

export const reviewerAssignSchema = z.object({
  reviewId: z.uuid(),
  reviewerEmployeeId: z.uuid(),
  kind: z.enum(REVIEWER_KINDS),
});

export const objectiveWriteSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(160),
  description: optionalText,
  level: z.enum(OBJECTIVE_LEVELS),
  ownerEmployeeId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  departmentId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  parentId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  periodKind: z.enum(OBJECTIVE_PERIODS),
  year: z.coerce.number().int().min(2020).max(2100),
  quarter: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(1).max(4).nullable()),
  visibility: z.enum(OBJECTIVE_VISIBILITIES),
  dueDate: optionalDate,
});

export const keyResultWriteSchema = z.object({
  objectiveId: z.uuid(),
  title: z.string().trim().min(2, "Key result is required.").max(160),
  targetValue: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a valid target."),
  unit: z.string().trim().min(1).max(20),
});

export const keyResultProgressSchema = z.object({
  keyResultId: z.uuid(),
  currentValue: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a valid value."),
});

export const goalCheckinSchema = z.object({
  objectiveId: z.uuid(),
  progress: z.coerce.number().min(0).max(100),
  confidence: z.coerce.number().int().min(0).max(100),
  comment: optionalText,
});

export const goalCommentSchema = z.object({
  objectiveId: z.uuid(),
  body: z.string().trim().min(2, "Comment is required.").max(1000),
});

export const courseWriteSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(160),
  description: optionalText,
  categoryId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  instructorName: optionalText,
  delivery: z.enum(COURSE_DELIVERIES),
  mandatory: z.boolean(),
  externalUrl: optionalText,
  durationHours: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.string().regex(/^\d+(\.\d{1,2})?$/).nullable()),
});

export const enrollmentProgressSchema = z.object({
  enrollmentId: z.uuid(),
  progress: z.coerce.number().min(0).max(100),
  score: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(0).max(100).nullable()),
});

export const learningPathWriteSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  description: optionalText,
});

export const skillWriteSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  category: z.string().trim().min(2, "Category is required.").max(80),
  description: optionalText,
});

export const employeeSkillWriteSchema = z.object({
  employeeId: z.uuid().optional(),
  skillId: z.uuid(),
  level: z.coerce.number().int().min(1).max(5),
  notes: optionalText,
});

export const careerPathWriteSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  fromDesignationId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  toDesignationId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  description: optionalText,
});

export const developmentPlanWriteSchema = z.object({
  employeeId: z.uuid(),
  title: z.string().trim().min(2, "Title is required.").max(160),
  targetDate: optionalDate,
  notes: optionalText,
});

export const developmentItemWriteSchema = z.object({
  planId: z.uuid(),
  title: z.string().trim().min(2, "Item is required.").max(160),
  skillId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  courseId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
});

export const criticalRoleWriteSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(160),
  designationId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  departmentId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  incumbentEmployeeId: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.uuid().nullable()),
  riskLevel: z.enum(CRITICAL_ROLE_RISKS),
  notes: optionalText,
});

export const successionCandidateWriteSchema = z.object({
  roleId: z.uuid(),
  employeeId: z.uuid(),
  readiness: z.enum(SUCCESSION_READINESS),
  notes: optionalText,
});
