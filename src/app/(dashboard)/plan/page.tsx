import { Suspense } from "react";
import { TeamPlanBoard } from "@/components/dashboard/team-plan";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  getWorkloadPerson,
  listAssignedWorkloadIssues,
  listTeamWorkload,
} from "@/db/queries/workload";
import { getLocalWorkDate } from "@/lib/dates";
import {
  buildMemberPlan,
  planPeriod,
  shiftPlanAnchor,
  type PlanView,
} from "@/lib/plan";
import {
  getOrganizationDateFormat,
  getOrganizationTimezone,
  getOrganizationWeekStartsOn,
} from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { isProjectAdmin } from "@/lib/project-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseView(value: string | undefined): PlanView {
  return value === "month" ? "month" : "week";
}

function parseAnchor(value: string | undefined, today: string) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today;
}

function planHref(view: PlanView, anchor: string) {
  return `/plan?view=${view}&start=${anchor}`;
}

async function PlanContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["issues.read", "projects.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view plans." />
      </section>
    );
  }

  const raw = await searchParams;
  const [timezone, dateFormat, weekStartsOn] = await Promise.all([
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
    getOrganizationWeekStartsOn(),
  ]);
  const today = getLocalWorkDate(new Date(), timezone);
  const view = parseView(firstValue(raw.view));
  const anchor = parseAnchor(firstValue(raw.start), today);
  const period = planPeriod({ anchor, view, weekStartsOn });
  const admin = isProjectAdmin(access.user);

  const roster = admin
    ? await listTeamWorkload()
    : [
        {
          person: (await getWorkloadPerson(access.user.id)) ?? {
            userId: access.user.id,
            name: access.user.name,
            employeeCode: null,
            employmentType: null,
            employmentStatus: "ACTIVE",
          },
          issues: await listAssignedWorkloadIssues([access.user.id]),
        },
      ];

  const rows = roster.map((row) => ({
    userId: row.person.userId,
    name: row.person.name,
    employeeCode: row.person.employeeCode,
    employmentStatus: row.person.employmentStatus,
    plan: buildMemberPlan(row.issues, {
      dates: period.dates,
      periodStart: period.start,
      periodEnd: period.end,
      employmentType: row.person.employmentType,
      employmentStatus: row.person.employmentStatus,
    }),
  }));

  return (
    <section className="space-y-6">
      <PageHeader
        title={admin ? "Team plan" : "My plan"}
        description={
          admin
            ? "Week and month plans for every team member, including scheduled work, overdue items, and unscheduled issues."
            : "Your week and month plan, including scheduled work, overdue items, and unscheduled issues."
        }
      />
      <TeamPlanBoard
        view={view}
        periodStart={period.start}
        periodEnd={period.end}
        previousHref={planHref(view, shiftPlanAnchor(anchor, view, -1))}
        nextHref={planHref(view, shiftPlanAnchor(anchor, view, 1))}
        weekHref={planHref("week", anchor)}
        monthHref={planHref("month", anchor)}
        todayHref={planHref(view, today)}
        dateFormat={dateFormat}
        rows={rows}
      />
    </section>
  );
}

export default function PlanPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlanContent searchParams={searchParams} />
    </Suspense>
  );
}
