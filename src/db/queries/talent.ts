import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  careerPaths,
  certificates,
  courseCategories,
  courseEnrollments,
  courses,
  criticalRoles,
  departments,
  designations,
  developmentPlanItems,
  developmentPlans,
  employeeSkills,
  employees,
  goalCheckins,
  goalComments,
  keyResults,
  learningPathCourses,
  learningPaths,
  objectives,
  performanceCycles,
  performanceResponses,
  performanceReviewers,
  performanceReviews,
  reviewTemplateQuestions,
  reviewTemplates,
  skills,
  successionCandidates,
  trainingSessions,
} from "@/db/schema";

const fromDesignation = alias(designations, "from_designation");
const toDesignation = alias(designations, "to_designation");

export async function listReviewTemplates() {
  return db.select().from(reviewTemplates).orderBy(asc(reviewTemplates.name));
}

export async function getReviewTemplate(id: string) {
  const [row] = await db
    .select()
    .from(reviewTemplates)
    .where(eq(reviewTemplates.id, id))
    .limit(1);
  return row ?? null;
}

export async function listTemplateQuestions(templateId: string) {
  return db
    .select()
    .from(reviewTemplateQuestions)
    .where(eq(reviewTemplateQuestions.templateId, templateId))
    .orderBy(asc(reviewTemplateQuestions.sortOrder));
}

export async function listPerformanceCycles() {
  return db
    .select({
      id: performanceCycles.id,
      name: performanceCycles.name,
      kind: performanceCycles.kind,
      startDate: performanceCycles.startDate,
      endDate: performanceCycles.endDate,
      status: performanceCycles.status,
      templateId: performanceCycles.templateId,
      templateName: reviewTemplates.name,
    })
    .from(performanceCycles)
    .innerJoin(
      reviewTemplates,
      eq(performanceCycles.templateId, reviewTemplates.id),
    )
    .orderBy(desc(performanceCycles.startDate));
}

export async function getPerformanceCycle(id: string) {
  const [row] = await db
    .select()
    .from(performanceCycles)
    .where(eq(performanceCycles.id, id))
    .limit(1);
  return row ?? null;
}

export async function listEligibleReviewEmployees() {
  return db
    .select({
      id: employees.id,
      managerId: employees.managerId,
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .where(inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]));
}

export async function listPerformanceReviews(filters?: {
  cycleId?: string;
  employeeId?: string;
  managerId?: string;
  employeeIds?: string[];
}) {
  const conditions = [];
  if (filters?.cycleId) {
    conditions.push(eq(performanceReviews.cycleId, filters.cycleId));
  }
  if (filters?.employeeId) {
    conditions.push(eq(performanceReviews.employeeId, filters.employeeId));
  }
  if (filters?.managerId) {
    conditions.push(eq(performanceReviews.managerId, filters.managerId));
  }
  if (filters?.employeeIds) {
    if (filters.employeeIds.length === 0) {
      return [];
    }
    conditions.push(inArray(performanceReviews.employeeId, filters.employeeIds));
  }
  return db
    .select({
      id: performanceReviews.id,
      cycleId: performanceReviews.cycleId,
      employeeId: performanceReviews.employeeId,
      managerId: performanceReviews.managerId,
      status: performanceReviews.status,
      overallRating: performanceReviews.overallRating,
      cycleName: performanceCycles.name,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(performanceReviews)
    .innerJoin(
      performanceCycles,
      eq(performanceReviews.cycleId, performanceCycles.id),
    )
    .innerJoin(employees, eq(performanceReviews.employeeId, employees.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(performanceReviews.createdAt));
}

export async function getPerformanceReview(id: string) {
  const [row] = await db
    .select({
      id: performanceReviews.id,
      cycleId: performanceReviews.cycleId,
      employeeId: performanceReviews.employeeId,
      managerId: performanceReviews.managerId,
      status: performanceReviews.status,
      overallRating: performanceReviews.overallRating,
      strengths: performanceReviews.strengths,
      improvements: performanceReviews.improvements,
      achievements: performanceReviews.achievements,
      developmentNotes: performanceReviews.developmentNotes,
      managerFeedback: performanceReviews.managerFeedback,
      employeeComments: performanceReviews.employeeComments,
      hrNotes: performanceReviews.hrNotes,
      cycleName: performanceCycles.name,
      templateId: performanceCycles.templateId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(performanceReviews)
    .innerJoin(
      performanceCycles,
      eq(performanceReviews.cycleId, performanceCycles.id),
    )
    .innerJoin(employees, eq(performanceReviews.employeeId, employees.id))
    .where(eq(performanceReviews.id, id))
    .limit(1);
  return row ?? null;
}

export async function listReviewReviewers(reviewId: string) {
  return db
    .select({
      id: performanceReviewers.id,
      reviewerEmployeeId: performanceReviewers.reviewerEmployeeId,
      kind: performanceReviewers.kind,
      status: performanceReviewers.status,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(performanceReviewers)
    .innerJoin(
      employees,
      eq(performanceReviewers.reviewerEmployeeId, employees.id),
    )
    .where(eq(performanceReviewers.reviewId, reviewId));
}

export async function listReviewResponses(reviewId: string) {
  return db
    .select()
    .from(performanceResponses)
    .where(eq(performanceResponses.reviewId, reviewId));
}

export async function listAssignedReviews(employeeId: string) {
  return db
    .select({
      id: performanceReviews.id,
      status: performanceReviews.status,
      cycleName: performanceCycles.name,
      firstName: employees.firstName,
      lastName: employees.lastName,
      kind: performanceReviewers.kind,
      reviewerStatus: performanceReviewers.status,
    })
    .from(performanceReviewers)
    .innerJoin(
      performanceReviews,
      eq(performanceReviewers.reviewId, performanceReviews.id),
    )
    .innerJoin(
      performanceCycles,
      eq(performanceReviews.cycleId, performanceCycles.id),
    )
    .innerJoin(employees, eq(performanceReviews.employeeId, employees.id))
    .where(eq(performanceReviewers.reviewerEmployeeId, employeeId))
    .orderBy(desc(performanceReviews.createdAt));
}

export async function listObjectives(filters?: {
  ownerEmployeeId?: string;
  ownerIds?: string[];
  level?: string;
}) {
  const conditions = [];
  if (filters?.ownerEmployeeId) {
    conditions.push(eq(objectives.ownerEmployeeId, filters.ownerEmployeeId));
  }
  if (filters?.ownerIds) {
    if (filters.ownerIds.length === 0) {
      return [];
    }
    conditions.push(inArray(objectives.ownerEmployeeId, filters.ownerIds));
  }
  if (filters?.level) {
    conditions.push(eq(objectives.level, filters.level));
  }
  return db
    .select({
      id: objectives.id,
      title: objectives.title,
      level: objectives.level,
      periodKind: objectives.periodKind,
      year: objectives.year,
      quarter: objectives.quarter,
      status: objectives.status,
      progress: objectives.progress,
      confidence: objectives.confidence,
      dueDate: objectives.dueDate,
      ownerEmployeeId: objectives.ownerEmployeeId,
      departmentId: objectives.departmentId,
      parentId: objectives.parentId,
      visibility: objectives.visibility,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(objectives)
    .leftJoin(employees, eq(objectives.ownerEmployeeId, employees.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(objectives.createdAt));
}

export async function getObjective(id: string) {
  const [row] = await db
    .select()
    .from(objectives)
    .where(eq(objectives.id, id))
    .limit(1);
  return row ?? null;
}

export async function listKeyResults(objectiveId: string) {
  return db
    .select()
    .from(keyResults)
    .where(eq(keyResults.objectiveId, objectiveId))
    .orderBy(asc(keyResults.title));
}

export async function getKeyResult(id: string) {
  const [row] = await db
    .select()
    .from(keyResults)
    .where(eq(keyResults.id, id))
    .limit(1);
  return row ?? null;
}

export async function listGoalCheckins(objectiveId: string) {
  return db
    .select({
      id: goalCheckins.id,
      progress: goalCheckins.progress,
      confidence: goalCheckins.confidence,
      comment: goalCheckins.comment,
      createdAt: goalCheckins.createdAt,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(goalCheckins)
    .innerJoin(employees, eq(goalCheckins.employeeId, employees.id))
    .where(eq(goalCheckins.objectiveId, objectiveId))
    .orderBy(desc(goalCheckins.createdAt));
}

export async function listGoalComments(objectiveId: string) {
  return db
    .select({
      id: goalComments.id,
      body: goalComments.body,
      createdAt: goalComments.createdAt,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(goalComments)
    .innerJoin(employees, eq(goalComments.employeeId, employees.id))
    .where(eq(goalComments.objectiveId, objectiveId))
    .orderBy(desc(goalComments.createdAt));
}

export async function listCourseCategories() {
  return db
    .select()
    .from(courseCategories)
    .where(eq(courseCategories.isActive, true))
    .orderBy(asc(courseCategories.name));
}

export async function listCourses(q?: string) {
  return db
    .select({
      id: courses.id,
      title: courses.title,
      delivery: courses.delivery,
      status: courses.status,
      mandatory: courses.mandatory,
      durationHours: courses.durationHours,
      categoryName: courseCategories.name,
    })
    .from(courses)
    .leftJoin(courseCategories, eq(courses.categoryId, courseCategories.id))
    .where(q ? ilike(courses.title, `%${q}%`) : undefined)
    .orderBy(asc(courses.title));
}

export async function getCourse(id: string) {
  const [row] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
  return row ?? null;
}

export async function listCourseEnrollments(filters?: {
  courseId?: string;
  employeeId?: string;
}) {
  const conditions = [];
  if (filters?.courseId) {
    conditions.push(eq(courseEnrollments.courseId, filters.courseId));
  }
  if (filters?.employeeId) {
    conditions.push(eq(courseEnrollments.employeeId, filters.employeeId));
  }
  return db
    .select({
      id: courseEnrollments.id,
      courseId: courseEnrollments.courseId,
      employeeId: courseEnrollments.employeeId,
      status: courseEnrollments.status,
      progress: courseEnrollments.progress,
      score: courseEnrollments.score,
      completedAt: courseEnrollments.completedAt,
      courseTitle: courses.title,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .innerJoin(employees, eq(courseEnrollments.employeeId, employees.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(courseEnrollments.enrolledAt));
}

export async function getEnrollment(id: string) {
  const [row] = await db
    .select()
    .from(courseEnrollments)
    .where(eq(courseEnrollments.id, id))
    .limit(1);
  return row ?? null;
}

export async function listTrainingSessions(courseId: string) {
  return db
    .select()
    .from(trainingSessions)
    .where(eq(trainingSessions.courseId, courseId))
    .orderBy(asc(trainingSessions.startsAt));
}

export async function listCertificates(employeeId?: string) {
  return db
    .select({
      id: certificates.id,
      issuedOn: certificates.issuedOn,
      expiresOn: certificates.expiresOn,
      employeeId: certificates.employeeId,
      courseTitle: courses.title,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(certificates)
    .innerJoin(courses, eq(certificates.courseId, courses.id))
    .innerJoin(employees, eq(certificates.employeeId, employees.id))
    .where(employeeId ? eq(certificates.employeeId, employeeId) : undefined)
    .orderBy(desc(certificates.issuedOn));
}

export async function listLearningPaths() {
  return db.select().from(learningPaths).orderBy(asc(learningPaths.name));
}

export async function listLearningPathCourses(pathId: string) {
  return db
    .select({
      id: learningPathCourses.id,
      courseId: learningPathCourses.courseId,
      sortOrder: learningPathCourses.sortOrder,
      title: courses.title,
    })
    .from(learningPathCourses)
    .innerJoin(courses, eq(learningPathCourses.courseId, courses.id))
    .where(eq(learningPathCourses.pathId, pathId))
    .orderBy(asc(learningPathCourses.sortOrder));
}

export async function listSkills() {
  return db
    .select()
    .from(skills)
    .where(eq(skills.isActive, true))
    .orderBy(asc(skills.name));
}

export async function listEmployeeSkills(employeeId: string) {
  return db
    .select({
      id: employeeSkills.id,
      skillId: employeeSkills.skillId,
      level: employeeSkills.level,
      assessedOn: employeeSkills.assessedOn,
      notes: employeeSkills.notes,
      skillName: skills.name,
      category: skills.category,
    })
    .from(employeeSkills)
    .innerJoin(skills, eq(employeeSkills.skillId, skills.id))
    .where(eq(employeeSkills.employeeId, employeeId))
    .orderBy(asc(skills.name));
}

export async function listCareerPaths() {
  return db
    .select({
      id: careerPaths.id,
      name: careerPaths.name,
      description: careerPaths.description,
      isActive: careerPaths.isActive,
      fromName: fromDesignation.name,
      toName: toDesignation.name,
    })
    .from(careerPaths)
    .leftJoin(fromDesignation, eq(careerPaths.fromDesignationId, fromDesignation.id))
    .leftJoin(toDesignation, eq(careerPaths.toDesignationId, toDesignation.id))
    .orderBy(asc(careerPaths.name));
}

export async function listDevelopmentPlans(employeeId?: string) {
  return db
    .select({
      id: developmentPlans.id,
      title: developmentPlans.title,
      status: developmentPlans.status,
      targetDate: developmentPlans.targetDate,
      employeeId: developmentPlans.employeeId,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(developmentPlans)
    .innerJoin(employees, eq(developmentPlans.employeeId, employees.id))
    .where(employeeId ? eq(developmentPlans.employeeId, employeeId) : undefined)
    .orderBy(desc(developmentPlans.createdAt));
}

export async function getDevelopmentPlan(id: string) {
  const [row] = await db
    .select()
    .from(developmentPlans)
    .where(eq(developmentPlans.id, id))
    .limit(1);
  return row ?? null;
}

export async function listDevelopmentPlanItems(planId: string) {
  return db
    .select()
    .from(developmentPlanItems)
    .where(eq(developmentPlanItems.planId, planId))
    .orderBy(asc(developmentPlanItems.title));
}

export async function listCriticalRoles() {
  return db
    .select({
      id: criticalRoles.id,
      title: criticalRoles.title,
      notes: criticalRoles.notes,
      riskLevel: criticalRoles.riskLevel,
      incumbentId: criticalRoles.incumbentEmployeeId,
      departmentName: departments.name,
      designationName: designations.name,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(criticalRoles)
    .leftJoin(departments, eq(criticalRoles.departmentId, departments.id))
    .leftJoin(designations, eq(criticalRoles.designationId, designations.id))
    .leftJoin(employees, eq(criticalRoles.incumbentEmployeeId, employees.id))
    .orderBy(asc(criticalRoles.title));
}

export async function listSuccessionCandidates(roleId: string) {
  return db
    .select({
      id: successionCandidates.id,
      employeeId: successionCandidates.employeeId,
      readiness: successionCandidates.readiness,
      notes: successionCandidates.notes,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(successionCandidates)
    .innerJoin(employees, eq(successionCandidates.employeeId, employees.id))
    .where(eq(successionCandidates.roleId, roleId));
}

export async function talentReportCounts() {
  const [reviews] = await db
    .select({
      total: sql<number>`count(*)::int`,
      finalized: sql<number>`count(*) filter (where ${performanceReviews.status} = 'FINALIZED')::int`,
    })
    .from(performanceReviews);
  const ratingRows = await db
    .select({
      rating: performanceReviews.overallRating,
      total: sql<number>`count(*)::int`,
    })
    .from(performanceReviews)
    .where(eq(performanceReviews.status, "FINALIZED"))
    .groupBy(performanceReviews.overallRating);
  const [goals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      completed: sql<number>`count(*) filter (where ${objectives.status} = 'COMPLETED')::int`,
    })
    .from(objectives);
  const [learning] = await db
    .select({
      total: sql<number>`count(*)::int`,
      completed: sql<number>`count(*) filter (where ${courseEnrollments.status} = 'COMPLETED')::int`,
    })
    .from(courseEnrollments);
  const [skillRows] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(employeeSkills);
  const [roles] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(criticalRoles);
  const [successors] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(successionCandidates);
  return {
    reviews: reviews ?? { total: 0, finalized: 0 },
    ratings: ratingRows,
    goals: goals ?? { total: 0, completed: 0 },
    learning: learning ?? { total: 0, completed: 0 },
    skills: skillRows?.total ?? 0,
    criticalRoles: roles?.total ?? 0,
    successors: successors?.total ?? 0,
  };
}

export async function searchTalent(q: string) {
  const pattern = `%${q}%`;
  const [cycleRows, courseRows, objectiveRows] = await Promise.all([
    db
      .select({ id: performanceCycles.id, name: performanceCycles.name })
      .from(performanceCycles)
      .where(ilike(performanceCycles.name, pattern))
      .limit(5),
    db
      .select({ id: courses.id, title: courses.title })
      .from(courses)
      .where(ilike(courses.title, pattern))
      .limit(5),
    db
      .select({
        id: objectives.id,
        title: objectives.title,
        ownerEmployeeId: objectives.ownerEmployeeId,
        departmentId: objectives.departmentId,
        visibility: objectives.visibility,
      })
      .from(objectives)
      .where(or(ilike(objectives.title, pattern), ilike(objectives.description, pattern)))
      .limit(12),
  ]);
  return { cycles: cycleRows, courses: courseRows, objectives: objectiveRows };
}
