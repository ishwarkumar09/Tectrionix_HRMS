import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  employeeDocuments,
  employeeFinancialProfiles,
  employeePersonalProfiles,
  employeeProfessionalProfiles,
  employees,
  employmentHistory,
  profileCorrectionRequests,
} from "@/db/schema";

export async function getPersonalProfile(employeeId: string) {
  const [row] = await db
    .select()
    .from(employeePersonalProfiles)
    .where(eq(employeePersonalProfiles.employeeId, employeeId))
    .limit(1);
  return row ?? null;
}

export async function getProfessionalProfile(employeeId: string) {
  const [row] = await db
    .select()
    .from(employeeProfessionalProfiles)
    .where(eq(employeeProfessionalProfiles.employeeId, employeeId))
    .limit(1);
  return row ?? null;
}

export async function getFinancialProfile(employeeId: string) {
  const [row] = await db
    .select()
    .from(employeeFinancialProfiles)
    .where(eq(employeeFinancialProfiles.employeeId, employeeId))
    .limit(1);
  return row ?? null;
}

export async function listEmploymentHistory(employeeId: string) {
  return db
    .select()
    .from(employmentHistory)
    .where(eq(employmentHistory.employeeId, employeeId))
    .orderBy(desc(employmentHistory.effectiveDate), desc(employmentHistory.createdAt));
}

export async function listEmployeeDocuments(employeeId: string) {
  return db
    .select()
    .from(employeeDocuments)
    .where(
      and(
        eq(employeeDocuments.employeeId, employeeId),
        eq(employeeDocuments.isArchived, false),
      ),
    )
    .orderBy(desc(employeeDocuments.createdAt));
}

export async function getEmployeeDocument(id: string) {
  const [row] = await db
    .select()
    .from(employeeDocuments)
    .where(eq(employeeDocuments.id, id))
    .limit(1);
  return row ?? null;
}

export async function listProfileCorrections(employeeId?: string) {
  const query = db
    .select({
      id: profileCorrectionRequests.id,
      employeeId: profileCorrectionRequests.employeeId,
      fieldName: profileCorrectionRequests.fieldName,
      currentValue: profileCorrectionRequests.currentValue,
      requestedValue: profileCorrectionRequests.requestedValue,
      reason: profileCorrectionRequests.reason,
      status: profileCorrectionRequests.status,
      reviewComment: profileCorrectionRequests.reviewComment,
      createdAt: profileCorrectionRequests.createdAt,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(profileCorrectionRequests)
    .innerJoin(employees, eq(profileCorrectionRequests.employeeId, employees.id))
    .orderBy(desc(profileCorrectionRequests.createdAt));

  if (employeeId) {
    return query.where(eq(profileCorrectionRequests.employeeId, employeeId));
  }
  return query;
}

export async function listPendingProfileCorrections() {
  return db
    .select({
      id: profileCorrectionRequests.id,
      employeeId: profileCorrectionRequests.employeeId,
      fieldName: profileCorrectionRequests.fieldName,
      currentValue: profileCorrectionRequests.currentValue,
      requestedValue: profileCorrectionRequests.requestedValue,
      reason: profileCorrectionRequests.reason,
      status: profileCorrectionRequests.status,
      createdAt: profileCorrectionRequests.createdAt,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(profileCorrectionRequests)
    .innerJoin(employees, eq(profileCorrectionRequests.employeeId, employees.id))
    .where(eq(profileCorrectionRequests.status, "PENDING"))
    .orderBy(asc(profileCorrectionRequests.createdAt));
}
