import { and, asc, desc, eq, ilike, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import {
  applicationEvents,
  candidateApplications,
  candidates,
  departments,
  designations,
  employees,
  exitClearanceItems,
  exitInterviews,
  exitRequests,
  interviewFeedback,
  interviews,
  jobOffers,
  jobPostings,
  jobRequisitions,
  onboardingCases,
  onboardingTasks,
  onboardingTemplateTasks,
  onboardingTemplates,
  probationReviews,
} from "@/db/schema";

export async function listRequisitions() {
  return db
    .select({
      id: jobRequisitions.id,
      title: jobRequisitions.title,
      openings: jobRequisitions.openings,
      employmentType: jobRequisitions.employmentType,
      workLocation: jobRequisitions.workLocation,
      status: jobRequisitions.status,
      reason: jobRequisitions.reason,
      notes: jobRequisitions.notes,
      departmentId: jobRequisitions.departmentId,
      designationId: jobRequisitions.designationId,
      hiringManagerId: jobRequisitions.hiringManagerId,
      departmentName: departments.name,
      designationName: designations.name,
      createdAt: jobRequisitions.createdAt,
    })
    .from(jobRequisitions)
    .leftJoin(departments, eq(jobRequisitions.departmentId, departments.id))
    .leftJoin(designations, eq(jobRequisitions.designationId, designations.id))
    .orderBy(desc(jobRequisitions.createdAt));
}

export async function getRequisition(id: string) {
  const [row] = await db
    .select()
    .from(jobRequisitions)
    .where(eq(jobRequisitions.id, id))
    .limit(1);
  return row ?? null;
}

export async function listPostings() {
  return db
    .select({
      id: jobPostings.id,
      requisitionId: jobPostings.requisitionId,
      title: jobPostings.title,
      description: jobPostings.description,
      status: jobPostings.status,
      publishedAt: jobPostings.publishedAt,
      closesOn: jobPostings.closesOn,
      requisitionTitle: jobRequisitions.title,
      requisitionStatus: jobRequisitions.status,
    })
    .from(jobPostings)
    .innerJoin(jobRequisitions, eq(jobPostings.requisitionId, jobRequisitions.id))
    .orderBy(desc(jobPostings.createdAt));
}

export async function getPosting(id: string) {
  const [row] = await db
    .select()
    .from(jobPostings)
    .where(eq(jobPostings.id, id))
    .limit(1);
  return row ?? null;
}

export async function listOpenPostings() {
  return db
    .select({
      id: jobPostings.id,
      title: jobPostings.title,
    })
    .from(jobPostings)
    .where(eq(jobPostings.status, "OPEN"))
    .orderBy(asc(jobPostings.title));
}

export async function listCandidates(query?: string) {
  const pattern = query?.trim() ? `%${query.trim()}%` : null;
  return db
    .select({
      id: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      email: candidates.email,
      phone: candidates.phone,
      source: candidates.source,
      hiredEmployeeId: candidates.hiredEmployeeId,
      resumeFileName: candidates.resumeFileName,
      createdAt: candidates.createdAt,
    })
    .from(candidates)
    .where(
      pattern
        ? or(
            ilike(candidates.firstName, pattern),
            ilike(candidates.lastName, pattern),
            ilike(candidates.email, pattern),
          )
        : undefined,
    )
    .orderBy(desc(candidates.createdAt));
}

export async function getCandidate(id: string) {
  const [row] = await db
    .select()
    .from(candidates)
    .where(eq(candidates.id, id))
    .limit(1);
  return row ?? null;
}

export async function getCandidateByEmail(email: string) {
  const [row] = await db
    .select()
    .from(candidates)
    .where(eq(candidates.email, email))
    .limit(1);
  return row ?? null;
}

export async function listApplications(filters?: {
  candidateId?: string;
  postingId?: string;
  interviewerEmployeeId?: string;
}) {
  const conditions = [];
  if (filters?.candidateId) {
    conditions.push(eq(candidateApplications.candidateId, filters.candidateId));
  }
  if (filters?.postingId) {
    conditions.push(eq(candidateApplications.postingId, filters.postingId));
  }

  const rows = await db
    .select({
      id: candidateApplications.id,
      candidateId: candidateApplications.candidateId,
      postingId: candidateApplications.postingId,
      stage: candidateApplications.stage,
      appliedOn: candidateApplications.appliedOn,
      notes: candidateApplications.notes,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      email: candidates.email,
      postingTitle: jobPostings.title,
      requisitionId: jobPostings.requisitionId,
    })
    .from(candidateApplications)
    .innerJoin(candidates, eq(candidateApplications.candidateId, candidates.id))
    .innerJoin(jobPostings, eq(candidateApplications.postingId, jobPostings.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(candidateApplications.createdAt));

  if (!filters?.interviewerEmployeeId) {
    return rows;
  }

  const interviewRows = await db
    .select({ applicationId: interviews.applicationId })
    .from(interviews)
    .where(eq(interviews.interviewerEmployeeId, filters.interviewerEmployeeId));
  const allowed = new Set(interviewRows.map((row) => row.applicationId));
  return rows.filter((row) => allowed.has(row.id));
}

export async function getApplication(id: string) {
  const [row] = await db
    .select()
    .from(candidateApplications)
    .where(eq(candidateApplications.id, id))
    .limit(1);
  return row ?? null;
}

export async function listApplicationEvents(applicationId: string) {
  return db
    .select()
    .from(applicationEvents)
    .where(eq(applicationEvents.applicationId, applicationId))
    .orderBy(desc(applicationEvents.createdAt));
}

export async function listInterviews(filters?: {
  interviewerEmployeeId?: string;
  applicationId?: string;
}) {
  const conditions = [];
  if (filters?.interviewerEmployeeId) {
    conditions.push(eq(interviews.interviewerEmployeeId, filters.interviewerEmployeeId));
  }
  if (filters?.applicationId) {
    conditions.push(eq(interviews.applicationId, filters.applicationId));
  }

  return db
    .select({
      id: interviews.id,
      applicationId: interviews.applicationId,
      interviewerEmployeeId: interviews.interviewerEmployeeId,
      scheduledAt: interviews.scheduledAt,
      mode: interviews.mode,
      status: interviews.status,
      location: interviews.location,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      postingTitle: jobPostings.title,
      interviewerFirstName: employees.firstName,
      interviewerLastName: employees.lastName,
      recommendation: interviewFeedback.recommendation,
      rating: interviewFeedback.rating,
      comments: interviewFeedback.comments,
    })
    .from(interviews)
    .innerJoin(
      candidateApplications,
      eq(interviews.applicationId, candidateApplications.id),
    )
    .innerJoin(candidates, eq(candidateApplications.candidateId, candidates.id))
    .innerJoin(jobPostings, eq(candidateApplications.postingId, jobPostings.id))
    .innerJoin(employees, eq(interviews.interviewerEmployeeId, employees.id))
    .leftJoin(interviewFeedback, eq(interviewFeedback.interviewId, interviews.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(interviews.scheduledAt));
}

export async function getInterview(id: string) {
  const [row] = await db
    .select()
    .from(interviews)
    .where(eq(interviews.id, id))
    .limit(1);
  return row ?? null;
}

export async function listOffers() {
  return db
    .select({
      id: jobOffers.id,
      applicationId: jobOffers.applicationId,
      candidateId: jobOffers.candidateId,
      status: jobOffers.status,
      jobTitle: jobOffers.jobTitle,
      joiningDate: jobOffers.joiningDate,
      employmentType: jobOffers.employmentType,
      probationMonths: jobOffers.probationMonths,
      compensationNote: jobOffers.compensationNote,
      hiredEmployeeId: jobOffers.hiredEmployeeId,
      letterFileName: jobOffers.letterFileName,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      email: candidates.email,
      postingTitle: jobPostings.title,
      requisitionId: jobPostings.requisitionId,
      departmentId: jobRequisitions.departmentId,
      designationId: jobRequisitions.designationId,
      hiringManagerId: jobRequisitions.hiringManagerId,
      workLocation: jobRequisitions.workLocation,
    })
    .from(jobOffers)
    .innerJoin(candidates, eq(jobOffers.candidateId, candidates.id))
    .innerJoin(
      candidateApplications,
      eq(jobOffers.applicationId, candidateApplications.id),
    )
    .innerJoin(jobPostings, eq(candidateApplications.postingId, jobPostings.id))
    .innerJoin(jobRequisitions, eq(jobPostings.requisitionId, jobRequisitions.id))
    .orderBy(desc(jobOffers.createdAt));
}

export async function getOffer(id: string) {
  const [row] = await db.select().from(jobOffers).where(eq(jobOffers.id, id)).limit(1);
  return row ?? null;
}

export async function getDefaultOnboardingTemplate() {
  const [row] = await db
    .select()
    .from(onboardingTemplates)
    .where(
      and(eq(onboardingTemplates.isDefault, true), eq(onboardingTemplates.isActive, true)),
    )
    .limit(1);
  return row ?? null;
}

export async function listOnboardingTemplateTasks(templateId: string) {
  return db
    .select()
    .from(onboardingTemplateTasks)
    .where(eq(onboardingTemplateTasks.templateId, templateId))
    .orderBy(asc(onboardingTemplateTasks.sortOrder));
}

export async function listOnboardingCases() {
  return db
    .select({
      id: onboardingCases.id,
      employeeId: onboardingCases.employeeId,
      status: onboardingCases.status,
      startedOn: onboardingCases.startedOn,
      completedOn: onboardingCases.completedOn,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      managerId: employees.managerId,
    })
    .from(onboardingCases)
    .innerJoin(employees, eq(onboardingCases.employeeId, employees.id))
    .orderBy(desc(onboardingCases.createdAt));
}

export async function getOnboardingCase(id: string) {
  const [row] = await db
    .select()
    .from(onboardingCases)
    .where(eq(onboardingCases.id, id))
    .limit(1);
  return row ?? null;
}

export async function getOnboardingCaseByEmployee(employeeId: string) {
  const [row] = await db
    .select()
    .from(onboardingCases)
    .where(eq(onboardingCases.employeeId, employeeId))
    .limit(1);
  return row ?? null;
}

export async function listOnboardingTasks(caseId: string) {
  return db
    .select({
      id: onboardingTasks.id,
      caseId: onboardingTasks.caseId,
      title: onboardingTasks.title,
      ownerRole: onboardingTasks.ownerRole,
      ownerEmployeeId: onboardingTasks.ownerEmployeeId,
      dueDate: onboardingTasks.dueDate,
      status: onboardingTasks.status,
      completedAt: onboardingTasks.completedAt,
      sortOrder: onboardingTasks.sortOrder,
      ownerFirstName: employees.firstName,
      ownerLastName: employees.lastName,
    })
    .from(onboardingTasks)
    .leftJoin(employees, eq(onboardingTasks.ownerEmployeeId, employees.id))
    .where(eq(onboardingTasks.caseId, caseId))
    .orderBy(asc(onboardingTasks.sortOrder));
}

export async function getOnboardingTask(id: string) {
  const [row] = await db
    .select()
    .from(onboardingTasks)
    .where(eq(onboardingTasks.id, id))
    .limit(1);
  return row ?? null;
}

export async function listProbationEmployees() {
  return db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      joiningDate: employees.joiningDate,
      probationEndDate: employees.probationEndDate,
      confirmationDate: employees.confirmationDate,
      managerId: employees.managerId,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .where(
      and(
        isNull(employees.confirmationDate),
        inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]),
      ),
    )
    .orderBy(asc(employees.probationEndDate), asc(employees.firstName));
}

export async function listProbationReviews(employeeId?: string) {
  return db
    .select({
      id: probationReviews.id,
      employeeId: probationReviews.employeeId,
      reviewDate: probationReviews.reviewDate,
      recommendation: probationReviews.recommendation,
      extendTo: probationReviews.extendTo,
      notes: probationReviews.notes,
      status: probationReviews.status,
      reviewNote: probationReviews.reviewNote,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(probationReviews)
    .innerJoin(employees, eq(probationReviews.employeeId, employees.id))
    .where(employeeId ? eq(probationReviews.employeeId, employeeId) : undefined)
    .orderBy(desc(probationReviews.createdAt));
}

export async function getProbationReview(id: string) {
  const [row] = await db
    .select()
    .from(probationReviews)
    .where(eq(probationReviews.id, id))
    .limit(1);
  return row ?? null;
}

export async function listExitRequests(filters?: { employeeId?: string }) {
  return db
    .select({
      id: exitRequests.id,
      employeeId: exitRequests.employeeId,
      kind: exitRequests.kind,
      status: exitRequests.status,
      reason: exitRequests.reason,
      lastWorkingDay: exitRequests.lastWorkingDay,
      managerNote: exitRequests.managerNote,
      hrNote: exitRequests.hrNote,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      managerId: employees.managerId,
      createdAt: exitRequests.createdAt,
    })
    .from(exitRequests)
    .innerJoin(employees, eq(exitRequests.employeeId, employees.id))
    .where(filters?.employeeId ? eq(exitRequests.employeeId, filters.employeeId) : undefined)
    .orderBy(desc(exitRequests.createdAt));
}

export async function getExitRequest(id: string) {
  const [row] = await db
    .select()
    .from(exitRequests)
    .where(eq(exitRequests.id, id))
    .limit(1);
  return row ?? null;
}

export async function listClearanceItems(exitRequestId: string) {
  return db
    .select()
    .from(exitClearanceItems)
    .where(eq(exitClearanceItems.exitRequestId, exitRequestId))
    .orderBy(asc(exitClearanceItems.sortOrder));
}

export async function getClearanceItem(id: string) {
  const [row] = await db
    .select()
    .from(exitClearanceItems)
    .where(eq(exitClearanceItems.id, id))
    .limit(1);
  return row ?? null;
}

export async function getExitInterview(exitRequestId: string) {
  const [row] = await db
    .select()
    .from(exitInterviews)
    .where(eq(exitInterviews.exitRequestId, exitRequestId))
    .limit(1);
  return row ?? null;
}

export async function searchHiringRecords(pattern: string) {
  const [candidateRows, requisitionRows] = await Promise.all([
    db
      .select({
        id: candidates.id,
        firstName: candidates.firstName,
        lastName: candidates.lastName,
        email: candidates.email,
      })
      .from(candidates)
      .where(
        or(
          ilike(candidates.firstName, pattern),
          ilike(candidates.lastName, pattern),
          ilike(candidates.email, pattern),
        ),
      )
      .limit(6),
    db
      .select({ id: jobRequisitions.id, title: jobRequisitions.title })
      .from(jobRequisitions)
      .where(ilike(jobRequisitions.title, pattern))
      .limit(4),
  ]);
  return { candidateRows, requisitionRows };
}
