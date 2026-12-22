export const SURVEY_KINDS = [
  "PULSE",
  "SATISFACTION",
  "ENGAGEMENT",
  "ENPS",
  "FEEDBACK",
] as const;
export const SURVEY_STATUSES = ["DRAFT", "OPEN", "CLOSED"] as const;
export const SURVEY_QUESTION_KINDS = ["RATING", "TEXT", "ENPS", "SINGLE"] as const;
export const SUGGESTION_STATUSES = ["OPEN", "REVIEWED", "ACCEPTED", "DECLINED"] as const;
export const ANNOUNCEMENT_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export const POLL_STATUSES = ["OPEN", "CLOSED"] as const;
export const TICKET_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export const TICKET_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "WAITING",
  "RESOLVED",
  "CLOSED",
  "ESCALATED",
] as const;
export const KNOWLEDGE_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export const DOCUMENT_VISIBILITIES = ["ORGANIZATION", "HR"] as const;
export const DOCUMENT_TEMPLATE_KINDS = [
  "OFFER_LETTER",
  "EMPLOYMENT_CONTRACT",
  "EXPERIENCE_LETTER",
  "POLICY",
  "OTHER",
] as const;
export const GENERATED_DOCUMENT_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "SIGNED",
] as const;

export const ANONYMOUS_REPORT_MIN = 3;

export const DEFAULT_RECOGNITION_BADGES = [
  { name: "Helping hand", description: "Supported a colleague without being asked." },
  { name: "Customer champion", description: "Went beyond for a customer or stakeholder." },
  { name: "Quality craft", description: "Raised the quality of shared work." },
] as const;

export const DEFAULT_HELPDESK_CATEGORIES = [
  { name: "Payroll", queue: "HR" },
  { name: "Attendance", queue: "HR" },
  { name: "Leave", queue: "HR" },
  { name: "Benefits", queue: "HR" },
  { name: "Policy", queue: "HR" },
  { name: "Documents", queue: "HR" },
  { name: "Grievance", queue: "HR" },
] as const;

export const DEFAULT_SLA_POLICIES = [
  { name: "Low priority", priority: "LOW", responseHours: 24, resolutionHours: 72 },
  { name: "Medium priority", priority: "MEDIUM", responseHours: 8, resolutionHours: 48 },
  { name: "High priority", priority: "HIGH", responseHours: 4, resolutionHours: 24 },
  { name: "Urgent priority", priority: "URGENT", responseHours: 1, resolutionHours: 8 },
] as const;

export const DEFAULT_DOCUMENT_CATEGORIES = [
  "Policy",
  "Handbook",
  "Template",
  "Certificate",
] as const;

export function experienceStatusLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function enpsScore(scores: number[]) {
  if (scores.length === 0) {
    return null;
  }
  const promoters = scores.filter((score) => score >= 9).length;
  const detractors = scores.filter((score) => score <= 6).length;
  return Math.round(((promoters - detractors) / scores.length) * 100);
}

export function canShowAnonymousBreakdown(responseCount: number, isAnonymous: boolean) {
  return !isAnonymous || responseCount >= ANONYMOUS_REPORT_MIN;
}

export function addHours(from: Date, hours: number) {
  return new Date(from.getTime() + hours * 60 * 60 * 1000);
}

export function nextTicketNumber(existingCount: number) {
  return `HD-${String(existingCount + 1).padStart(4, "0")}`;
}

export function renderTemplate(
  body: string,
  values: Record<string, string>,
) {
  return body.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (_, key: string) => values[key] ?? "");
}

function monthDay(value: string) {
  return value.slice(5, 10);
}

function daysUntil(today: string, monthDayValue: string) {
  const year = Number(today.slice(0, 4));
  const current = new Date(`${today}T00:00:00Z`);
  let next = new Date(`${year}-${monthDayValue}T00:00:00Z`);
  if (Number.isNaN(next.getTime())) {
    return null;
  }
  if (next < current) {
    next = new Date(`${year + 1}-${monthDayValue}T00:00:00Z`);
  }
  return Math.round((next.getTime() - current.getTime()) / 86_400_000);
}

export function upcomingCelebrations(
  rows: Array<{
    id: string;
    firstName: string;
    lastName: string;
    joiningDate: string;
    dateOfBirth: string | null;
  }>,
  today: string,
  withinDays = 30,
) {
  const events: Array<{
    id: string;
    employeeId: string;
    name: string;
    kind: "Birthday" | "Work anniversary";
    dateLabel: string;
    daysUntil: number;
    years?: number;
  }> = [];
  for (const row of rows) {
    const name = `${row.firstName} ${row.lastName}`.trim();
    if (row.dateOfBirth) {
      const remaining = daysUntil(today, monthDay(row.dateOfBirth));
      if (remaining !== null && remaining <= withinDays) {
        events.push({
          id: `${row.id}-birthday`,
          employeeId: row.id,
          name,
          kind: "Birthday",
          dateLabel: monthDay(row.dateOfBirth),
          daysUntil: remaining,
        });
      }
    }
    const remainingAnniversary = daysUntil(today, monthDay(row.joiningDate));
    if (remainingAnniversary !== null && remainingAnniversary <= withinDays) {
      const years =
        Number(today.slice(0, 4)) -
        Number(row.joiningDate.slice(0, 4)) +
        (remainingAnniversary === 0 || monthDay(today) <= monthDay(row.joiningDate) ? 0 : 1);
      if (years >= 1) {
        events.push({
          id: `${row.id}-anniversary`,
          employeeId: row.id,
          name,
          kind: "Work anniversary",
          dateLabel: monthDay(row.joiningDate),
          daysUntil: remainingAnniversary,
          years,
        });
      }
    }
  }
  return events.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name));
}
