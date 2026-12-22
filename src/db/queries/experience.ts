import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  announcements,
  documentDownloadEvents,
  companyDocumentCategories,
  companyDocuments,
  companyDocumentVersions,
  documentTemplates,
  employeePersonalProfiles,
  employees,
  generatedDocuments,
  helpdeskAttachments,
  helpdeskCategories,
  helpdeskComments,
  helpdeskSlaPolicies,
  helpdeskTickets,
  knowledgeArticles,
  pollOptions,
  polls,
  pollVotes,
  recognitionBadges,
  recognitions,
  suggestions,
  surveyAnswers,
  surveyCompletions,
  surveyQuestions,
  surveyResponses,
  surveys,
} from "@/db/schema";

const fromEmployee = alias(employees, "from_employee");
const toEmployee = alias(employees, "to_employee");
const assignee = alias(employees, "assignee_employee");

export async function listSurveys() {
  return db.select().from(surveys).orderBy(desc(surveys.createdAt));
}

export async function getSurvey(id: string) {
  const [row] = await db.select().from(surveys).where(eq(surveys.id, id)).limit(1);
  return row ?? null;
}

export async function listSurveyQuestions(surveyId: string) {
  return db
    .select()
    .from(surveyQuestions)
    .where(eq(surveyQuestions.surveyId, surveyId))
    .orderBy(asc(surveyQuestions.sortOrder));
}

export async function getSurveyCompletion(surveyId: string, employeeId: string) {
  const [row] = await db
    .select()
    .from(surveyCompletions)
    .where(
      and(
        eq(surveyCompletions.surveyId, surveyId),
        eq(surveyCompletions.employeeId, employeeId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listOpenSurveysForEmployee(employeeId: string) {
  const open = await db
    .select()
    .from(surveys)
    .where(eq(surveys.status, "OPEN"))
    .orderBy(desc(surveys.createdAt));
  const completions = await db
    .select({ surveyId: surveyCompletions.surveyId })
    .from(surveyCompletions)
    .where(eq(surveyCompletions.employeeId, employeeId));
  const done = new Set(completions.map((row) => row.surveyId));
  return open.map((survey) => ({ ...survey, completed: done.has(survey.id) }));
}

export async function surveyReport(surveyId: string) {
  const survey = await getSurvey(surveyId);
  if (!survey) {
    return null;
  }
  const questions = await listSurveyQuestions(surveyId);
  const responses = await db
    .select()
    .from(surveyResponses)
    .where(eq(surveyResponses.surveyId, surveyId));
  const answers = responses.length
    ? await db
        .select()
        .from(surveyAnswers)
        .where(
          sql`${surveyAnswers.responseId} in (${sql.join(
            responses.map((row) => sql`${row.id}`),
            sql`, `,
          )})`,
        )
    : [];
  return { survey, questions, responses, answers };
}

export async function listSuggestions() {
  return db
    .select({
      id: suggestions.id,
      title: suggestions.title,
      body: suggestions.body,
      isAnonymous: suggestions.isAnonymous,
      status: suggestions.status,
      reviewNotes: suggestions.reviewNotes,
      createdAt: suggestions.createdAt,
      employeeId: suggestions.employeeId,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(suggestions)
    .leftJoin(employees, eq(suggestions.employeeId, employees.id))
    .orderBy(desc(suggestions.createdAt));
}

export async function listRecognitionBadges() {
  return db
    .select()
    .from(recognitionBadges)
    .where(eq(recognitionBadges.isActive, true))
    .orderBy(asc(recognitionBadges.name));
}

export async function listRecognitions() {
  return db
    .select({
      id: recognitions.id,
      message: recognitions.message,
      createdAt: recognitions.createdAt,
      badgeName: recognitionBadges.name,
      fromFirstName: fromEmployee.firstName,
      fromLastName: fromEmployee.lastName,
      toFirstName: toEmployee.firstName,
      toLastName: toEmployee.lastName,
      toEmployeeId: recognitions.toEmployeeId,
    })
    .from(recognitions)
    .innerJoin(fromEmployee, eq(recognitions.fromEmployeeId, fromEmployee.id))
    .innerJoin(toEmployee, eq(recognitions.toEmployeeId, toEmployee.id))
    .leftJoin(recognitionBadges, eq(recognitions.badgeId, recognitionBadges.id))
    .orderBy(desc(recognitions.createdAt));
}

export async function listAnnouncements(publishedOnly = false) {
  return db
    .select()
    .from(announcements)
    .where(publishedOnly ? eq(announcements.status, "PUBLISHED") : undefined)
    .orderBy(desc(announcements.createdAt));
}

export async function getAnnouncement(id: string) {
  const [row] = await db
    .select()
    .from(announcements)
    .where(eq(announcements.id, id))
    .limit(1);
  return row ?? null;
}

export async function listPolls() {
  const rows = await db.select().from(polls).orderBy(desc(polls.createdAt));
  return Promise.all(
    rows.map(async (poll) => {
      const options = await db
        .select()
        .from(pollOptions)
        .where(eq(pollOptions.pollId, poll.id))
        .orderBy(asc(pollOptions.sortOrder));
      const votes = await db
        .select({
          optionId: pollVotes.optionId,
          count: sql<number>`count(*)`.mapWith(Number),
        })
        .from(pollVotes)
        .where(eq(pollVotes.pollId, poll.id))
        .groupBy(pollVotes.optionId);
      return { ...poll, options, votes };
    }),
  );
}

export async function getPollVote(pollId: string, employeeId: string) {
  const [row] = await db
    .select()
    .from(pollVotes)
    .where(and(eq(pollVotes.pollId, pollId), eq(pollVotes.employeeId, employeeId)))
    .limit(1);
  return row ?? null;
}

export async function listCelebrations() {
  return db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      joiningDate: employees.joiningDate,
      dateOfBirth: employeePersonalProfiles.dateOfBirth,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .leftJoin(
      employeePersonalProfiles,
      eq(employeePersonalProfiles.employeeId, employees.id),
    )
    .where(sql`${employees.employmentStatus} in ('ACTIVE', 'ON_LEAVE')`);
}

export async function listHelpdeskCategories() {
  return db
    .select()
    .from(helpdeskCategories)
    .where(eq(helpdeskCategories.isActive, true))
    .orderBy(asc(helpdeskCategories.name));
}

export async function listSlaPolicies() {
  return db.select().from(helpdeskSlaPolicies).orderBy(asc(helpdeskSlaPolicies.priority));
}

export async function getSlaPolicyByPriority(priority: string) {
  const [row] = await db
    .select()
    .from(helpdeskSlaPolicies)
    .where(
      and(
        eq(helpdeskSlaPolicies.priority, priority),
        eq(helpdeskSlaPolicies.isActive, true),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listHelpdeskTickets(filters?: {
  employeeId?: string;
  includeConfidential?: boolean;
}) {
  const conditions = [];
  if (filters?.employeeId) {
    conditions.push(eq(helpdeskTickets.employeeId, filters.employeeId));
  } else if (!filters?.includeConfidential) {
    conditions.push(eq(helpdeskTickets.isConfidential, false));
  }
  return db
    .select({
      id: helpdeskTickets.id,
      ticketNumber: helpdeskTickets.ticketNumber,
      subject: helpdeskTickets.subject,
      priority: helpdeskTickets.priority,
      status: helpdeskTickets.status,
      isConfidential: helpdeskTickets.isConfidential,
      responseDueAt: helpdeskTickets.responseDueAt,
      resolutionDueAt: helpdeskTickets.resolutionDueAt,
      createdAt: helpdeskTickets.createdAt,
      firstName: employees.firstName,
      lastName: employees.lastName,
      categoryName: helpdeskCategories.name,
      assigneeFirstName: assignee.firstName,
      assigneeLastName: assignee.lastName,
    })
    .from(helpdeskTickets)
    .innerJoin(employees, eq(helpdeskTickets.employeeId, employees.id))
    .leftJoin(helpdeskCategories, eq(helpdeskTickets.categoryId, helpdeskCategories.id))
    .leftJoin(assignee, eq(helpdeskTickets.assigneeEmployeeId, assignee.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(helpdeskTickets.createdAt));
}

export async function getHelpdeskTicket(id: string) {
  const [row] = await db
    .select()
    .from(helpdeskTickets)
    .where(eq(helpdeskTickets.id, id))
    .limit(1);
  return row ?? null;
}

export async function listHelpdeskComments(ticketId: string, includeInternal: boolean) {
  return db
    .select({
      id: helpdeskComments.id,
      body: helpdeskComments.body,
      isInternal: helpdeskComments.isInternal,
      createdAt: helpdeskComments.createdAt,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(helpdeskComments)
    .leftJoin(employees, eq(helpdeskComments.authorEmployeeId, employees.id))
    .where(
      includeInternal
        ? eq(helpdeskComments.ticketId, ticketId)
        : and(
            eq(helpdeskComments.ticketId, ticketId),
            eq(helpdeskComments.isInternal, false),
          ),
    )
    .orderBy(asc(helpdeskComments.createdAt));
}

export async function listHelpdeskAttachments(ticketId: string) {
  return db
    .select()
    .from(helpdeskAttachments)
    .where(eq(helpdeskAttachments.ticketId, ticketId))
    .orderBy(desc(helpdeskAttachments.createdAt));
}

export async function getHelpdeskAttachment(id: string) {
  const [row] = await db
    .select()
    .from(helpdeskAttachments)
    .where(eq(helpdeskAttachments.id, id))
    .limit(1);
  return row ?? null;
}

export async function countHelpdeskTickets() {
  const [row] = await db
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(helpdeskTickets);
  return row?.total ?? 0;
}

export async function listKnowledgeArticles(publishedOnly = false) {
  return db
    .select()
    .from(knowledgeArticles)
    .where(publishedOnly ? eq(knowledgeArticles.status, "PUBLISHED") : undefined)
    .orderBy(desc(knowledgeArticles.updatedAt));
}

export async function getKnowledgeArticle(id: string) {
  const [row] = await db
    .select()
    .from(knowledgeArticles)
    .where(eq(knowledgeArticles.id, id))
    .limit(1);
  return row ?? null;
}

export async function listCompanyDocumentCategories() {
  return db
    .select()
    .from(companyDocumentCategories)
    .where(eq(companyDocumentCategories.isActive, true))
    .orderBy(asc(companyDocumentCategories.name));
}

export async function listCompanyDocuments(includeHrOnly: boolean) {
  return db
    .select({
      id: companyDocuments.id,
      title: companyDocuments.title,
      visibility: companyDocuments.visibility,
      expiresOn: companyDocuments.expiresOn,
      currentVersion: companyDocuments.currentVersion,
      categoryName: companyDocumentCategories.name,
      updatedAt: companyDocuments.updatedAt,
    })
    .from(companyDocuments)
    .leftJoin(
      companyDocumentCategories,
      eq(companyDocuments.categoryId, companyDocumentCategories.id),
    )
    .where(
      includeHrOnly
        ? eq(companyDocuments.isArchived, false)
        : and(
            eq(companyDocuments.isArchived, false),
            eq(companyDocuments.visibility, "ORGANIZATION"),
          ),
    )
    .orderBy(desc(companyDocuments.updatedAt));
}

export async function getCompanyDocument(id: string) {
  const [row] = await db
    .select()
    .from(companyDocuments)
    .where(eq(companyDocuments.id, id))
    .limit(1);
  return row ?? null;
}

export async function listCompanyDocumentVersions(documentId: string) {
  return db
    .select()
    .from(companyDocumentVersions)
    .where(eq(companyDocumentVersions.documentId, documentId))
    .orderBy(desc(companyDocumentVersions.version));
}

export async function getCompanyDocumentVersion(id: string) {
  const [row] = await db
    .select()
    .from(companyDocumentVersions)
    .where(eq(companyDocumentVersions.id, id))
    .limit(1);
  return row ?? null;
}

export async function listDocumentTemplates() {
  return db
    .select()
    .from(documentTemplates)
    .where(eq(documentTemplates.isActive, true))
    .orderBy(asc(documentTemplates.name));
}

export async function getDocumentTemplate(id: string) {
  const [row] = await db
    .select()
    .from(documentTemplates)
    .where(eq(documentTemplates.id, id))
    .limit(1);
  return row ?? null;
}

export async function listGeneratedDocuments(employeeId?: string, employeeVisibleOnly = false) {
  const conditions = [];
  if (employeeId) {
    conditions.push(eq(generatedDocuments.employeeId, employeeId));
  }
  if (employeeVisibleOnly) {
    conditions.push(inArray(generatedDocuments.status, ["APPROVED", "SIGNED"]));
  }
  return db
    .select({
      id: generatedDocuments.id,
      title: generatedDocuments.title,
      status: generatedDocuments.status,
      signedName: generatedDocuments.signedName,
      createdAt: generatedDocuments.createdAt,
      employeeId: generatedDocuments.employeeId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      templateName: documentTemplates.name,
    })
    .from(generatedDocuments)
    .innerJoin(employees, eq(generatedDocuments.employeeId, employees.id))
    .leftJoin(documentTemplates, eq(generatedDocuments.templateId, documentTemplates.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(generatedDocuments.createdAt));
}

export async function getGeneratedDocument(id: string) {
  const [row] = await db
    .select()
    .from(generatedDocuments)
    .where(eq(generatedDocuments.id, id))
    .limit(1);
  return row ?? null;
}

export async function experienceReportCounts() {
  const [surveyRow] = await db
    .select({
      total: sql<number>`count(*)`.mapWith(Number),
      open: sql<number>`count(*) filter (where ${surveys.status} = 'OPEN')`.mapWith(Number),
    })
    .from(surveys);
  const [recognitionRow] = await db
    .select({ total: sql<number>`count(*)`.mapWith(Number) })
    .from(recognitions);
  const [ticketRow] = await db
    .select({
      total: sql<number>`count(*)`.mapWith(Number),
      open: sql<number>`count(*) filter (where ${helpdeskTickets.status} not in ('RESOLVED', 'CLOSED'))`.mapWith(Number),
    })
    .from(helpdeskTickets);
  const [articleRow] = await db
    .select({
      published: sql<number>`count(*) filter (where ${knowledgeArticles.status} = 'PUBLISHED')`.mapWith(Number),
    })
    .from(knowledgeArticles);
  return {
    surveys: surveyRow ?? { total: 0, open: 0 },
    recognitions: recognitionRow?.total ?? 0,
    tickets: ticketRow ?? { total: 0, open: 0 },
    articles: articleRow?.published ?? 0,
  };
}

export async function recordDocumentDownload(input: {
  documentKind: string;
  documentId: string;
  actorId: string;
}) {
  await db.insert(documentDownloadEvents).values(input);
}

export async function listOverdueHelpdeskTickets() {
  return db
    .select()
    .from(helpdeskTickets)
    .where(
      and(
        sql`${helpdeskTickets.status} not in ('RESOLVED', 'CLOSED', 'ESCALATED')`,
        sql`${helpdeskTickets.resolutionDueAt} is not null`,
        sql`${helpdeskTickets.resolutionDueAt} < now()`,
      ),
    );
}

export async function searchExperience(q: string) {
  const pattern = `%${q}%`;
  const [announcementRows, articleRows, ticketRows, documentRows] = await Promise.all([
    db
      .select({ id: announcements.id, title: announcements.title })
      .from(announcements)
      .where(
        and(eq(announcements.status, "PUBLISHED"), ilike(announcements.title, pattern)),
      )
      .limit(5),
    db
      .select({ id: knowledgeArticles.id, title: knowledgeArticles.title })
      .from(knowledgeArticles)
      .where(
        and(
          eq(knowledgeArticles.status, "PUBLISHED"),
          or(ilike(knowledgeArticles.title, pattern), ilike(knowledgeArticles.body, pattern)),
        ),
      )
      .limit(5),
    db
      .select({
        id: helpdeskTickets.id,
        ticketNumber: helpdeskTickets.ticketNumber,
        subject: helpdeskTickets.subject,
        employeeId: helpdeskTickets.employeeId,
        isConfidential: helpdeskTickets.isConfidential,
      })
      .from(helpdeskTickets)
      .where(
        or(
          ilike(helpdeskTickets.ticketNumber, pattern),
          ilike(helpdeskTickets.subject, pattern),
        ),
      )
      .limit(8),
    db
      .select({
        id: companyDocuments.id,
        title: companyDocuments.title,
        visibility: companyDocuments.visibility,
      })
      .from(companyDocuments)
      .where(
        and(eq(companyDocuments.isArchived, false), ilike(companyDocuments.title, pattern)),
      )
      .limit(5),
  ]);
  return {
    announcements: announcementRows,
    articles: articleRows,
    tickets: ticketRows,
    documents: documentRows,
  };
}
