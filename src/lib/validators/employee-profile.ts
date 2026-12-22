import { z } from "zod";
import {
  DOCUMENT_CATEGORIES,
  GENDER_OPTIONS,
  PROFILE_CORRECTION_FIELDS,
} from "@/lib/hrms-constants";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value.length === 0 ? null : value));

const optionalDate = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable());

export const personalProfileSchema = z.object({
  dateOfBirth: optionalDate,
  gender: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.enum(GENDER_OPTIONS).nullable()),
  personalEmail: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value.toLowerCase()))
    .pipe(z.email().nullable()),
  addressLine1: optionalText(120),
  addressLine2: optionalText(120),
  city: optionalText(80),
  state: optionalText(80),
  postalCode: optionalText(20),
  country: optionalText(80),
  nationality: optionalText(80),
  emergencyContactName: optionalText(80),
  emergencyContactPhone: optionalText(40),
  emergencyContactRelation: optionalText(40),
});

export const professionalProfileSchema = z.object({
  skills: z.string().trim().max(500),
  qualifications: z.string().trim().max(500),
  certifications: z.string().trim().max(500),
  languages: z.string().trim().max(240),
  previousExperience: optionalText(2000),
  jobDescription: optionalText(2000),
  professionalInterests: optionalText(500),
});

export const financialProfileSchema = z.object({
  bankName: optionalText(80),
  accountHolderName: optionalText(80),
  accountNumber: optionalText(34),
  ifscCode: optionalText(20),
  panNumber: optionalText(20),
  taxRegime: optionalText(40),
});

export const documentUploadSchema = z.object({
  employeeId: z.uuid(),
  category: z.enum(DOCUMENT_CATEGORIES),
  title: z.string().trim().min(2).max(120),
  expiresOn: optionalDate,
});

export const profileCorrectionSchema = z.object({
  fieldName: z.enum(PROFILE_CORRECTION_FIELDS),
  requestedValue: z.string().trim().min(1).max(240),
  reason: z.string().trim().min(4).max(400),
});

export function splitList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
