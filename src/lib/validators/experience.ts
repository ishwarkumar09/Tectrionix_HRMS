import { z } from "zod";
import {
  ANNOUNCEMENT_STATUSES,
  DOCUMENT_TEMPLATE_KINDS,
  DOCUMENT_VISIBILITIES,
  KNOWLEDGE_STATUSES,
  POLL_STATUSES,
  SUGGESTION_STATUSES,
  SURVEY_KINDS,
  SURVEY_QUESTION_KINDS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "@/lib/experience-constants";

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null));

const optionalDate = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null));

export const surveyWriteSchema = z.object({
  title: z.string().trim().min(2, "Enter a survey title."),
  description: optionalText,
  kind: z.enum(SURVEY_KINDS),
  isAnonymous: z.boolean(),
  opensOn: optionalDate,
  closesOn: optionalDate,
});

export const surveyQuestionWriteSchema = z.object({
  surveyId: z.string().uuid(),
  prompt: z.string().trim().min(2, "Enter a question."),
  kind: z.enum(SURVEY_QUESTION_KINDS),
  options: optionalText,
});

export const suggestionWriteSchema = z.object({
  title: z.string().trim().min(2, "Enter a suggestion title."),
  body: z.string().trim().min(4, "Enter the suggestion."),
  isAnonymous: z.boolean(),
});

export const suggestionReviewSchema = z.object({
  suggestionId: z.string().uuid(),
  status: z.enum(SUGGESTION_STATUSES),
  reviewNotes: optionalText,
});

export const recognitionWriteSchema = z.object({
  toEmployeeId: z.string().uuid("Select an employee."),
  badgeId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
  message: z.string().trim().min(4, "Enter a recognition message."),
});

export const announcementWriteSchema = z.object({
  title: z.string().trim().min(2, "Enter an announcement title."),
  body: z.string().trim().min(4, "Enter the announcement."),
});

export const pollWriteSchema = z.object({
  question: z.string().trim().min(4, "Enter a poll question."),
  options: z.string().trim().min(3, "Enter at least two options, one per line."),
});

export const ticketWriteSchema = z.object({
  categoryId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
  subject: z.string().trim().min(3, "Enter a ticket subject."),
  description: z.string().trim().min(4, "Describe the request."),
  priority: z.enum(TICKET_PRIORITIES),
  isConfidential: z.boolean(),
});

export const ticketUpdateSchema = z.object({
  ticketId: z.string().uuid(),
  status: z.enum(TICKET_STATUSES),
  assigneeEmployeeId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
  priority: z.enum(TICKET_PRIORITIES),
});

export const ticketCommentSchema = z.object({
  ticketId: z.string().uuid(),
  body: z.string().trim().min(1, "Enter a comment."),
  isInternal: z.boolean(),
});

export const knowledgeWriteSchema = z.object({
  title: z.string().trim().min(2, "Enter an article title."),
  body: z.string().trim().min(4, "Enter the article."),
  category: z.string().trim().min(2, "Enter a category."),
  isFaq: z.boolean(),
  status: z.enum(KNOWLEDGE_STATUSES),
});

export const companyDocumentWriteSchema = z.object({
  title: z.string().trim().min(2, "Enter a document title."),
  categoryId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
  visibility: z.enum(DOCUMENT_VISIBILITIES),
  expiresOn: optionalDate,
});

export const documentTemplateWriteSchema = z.object({
  name: z.string().trim().min(2, "Enter a template name."),
  kind: z.enum(DOCUMENT_TEMPLATE_KINDS),
  body: z.string().trim().min(8, "Enter the template body."),
});

export const generateDocumentSchema = z.object({
  templateId: z.string().uuid("Select a template."),
  employeeId: z.string().uuid("Select an employee."),
  title: z.string().trim().min(2, "Enter a document title."),
});

export { ANNOUNCEMENT_STATUSES, POLL_STATUSES };
