import { Suspense } from "react";
import Link from "next/link";
import {
  PersonalWorkloadDashboard,
  TeamWorkloadDashboard,
} from "@/components/dashboard/workload-panels";
import { AttendanceControls } from "@/components/attendance/attendance-controls";
import { PageSkeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { attendanceStatusLabel } from "@/lib/attendance";
import { getAttendanceSnapshot } from "@/services/attendance";
import { getActiveSprint } from "@/db/queries/sprints";
import { listProjectsForUser } from "@/db/queries/projects";
import {
  getWorkloadPerson,
  listAssignedWorkloadIssues,
  listTeamWorkload,
} from "@/db/queries/workload";
import { getLocalWorkDate } from "@/lib/dates";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { isProjectAdmin } from "@/lib/project-access";
import { getCurrentUser } from "@/lib/session";
import { summarizeWorkload } from "@/lib/workload";

async function OverviewContent() {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  const [timezone, dateFormat] = await Promise.all([
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  const today = getLocalWorkDate(new Date(), timezone);
  const admin = isProjectAdmin(user);
  const attendance = await getAttendanceSnapshot(user.id);

  if (admin) {
    const team = await listTeamWorkload();
    const rows = team.map((row) => ({
      userId: row.person.userId,
      name: row.person.name,
      employeeCode: row.person.employeeCode,
      employmentStatus: row.person.employmentStatus,
      summary: summarizeWorkload(row.issues, {
        today,
        employmentType: row.person.employmentType,
        employmentStatus: row.person.employmentStatus,
      }),
    }));

    return (
      <section className="space-y-6">
        <PageHeader
          title="Team dashboard"
          description="Every member's daily tasks, backlog, and free time for today."
          actions={
            <>
              {attendance ? <AttendanceControls checkedIn={attendance.checkedIn} /> : null}
              <Link href="/attendance" className="text-sm underline">
                Attendance
              </Link>
              <Link href="/leave" className="text-sm underline">
                Leave
              </Link>
              <Link href="/plan" className="text-sm underline">
                Week and month plan
              </Link>
              <Link href="/my-work" className="text-sm underline">
                Open my work
              </Link>
            </>
          }
        />
        {attendance ? (
          <article className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium text-muted">Your attendance today</h2>
            <p className="mt-2 text-sm">
              {attendanceStatusLabel(attendance.status, attendance.checkedIn)}
            </p>
          </article>
        ) : null}
        <TeamWorkloadDashboard rows={rows} dateFormat={dateFormat} />
      </section>
    );
  }

  const [person, assigned, projects] = await Promise.all([
    getWorkloadPerson(user.id),
    listAssignedWorkloadIssues([user.id]),
    listProjectsForUser(user.id, false),
  ]);
  const summary = summarizeWorkload(assigned, {
    today,
    employmentType: person?.employmentType,
    employmentStatus: person?.employmentStatus,
  });
  const sprints = (
    await Promise.all(
      projects.slice(0, 8).map(async (project) => ({
        project,
        sprint: await getActiveSprint(project.id),
      })),
    )
  ).filter((row) => row.sprint);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Your dashboard"
        description="Your daily tasks, backlog, and free time for today."
        actions={
          <>
            {attendance ? <AttendanceControls checkedIn={attendance.checkedIn} /> : null}
            <Link href="/attendance" className="text-sm underline">
              Attendance
            </Link>
            <Link href="/leave" className="text-sm underline">
              Leave
            </Link>
            <Link href="/plan" className="text-sm underline">
              Week and month plan
            </Link>
            <Link href="/my-work" className="text-sm underline">
              Open my work
            </Link>
          </>
        }
      />
      {attendance ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Attendance today</h2>
          <p className="mt-2 text-sm">
            {attendanceStatusLabel(attendance.status, attendance.checkedIn)}
          </p>
        </article>
      ) : null}
      <PersonalWorkloadDashboard
        name={person?.name ?? user.name}
        summary={summary}
        dateFormat={dateFormat}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Projects</h2>
          {projects.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No projects yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {projects.slice(0, 8).map((project) => (
                <li key={project.id}>
                  <Link href={`/projects/${project.id}`} className="font-medium underline">
                    {project.key} · {project.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Active sprints</h2>
          {sprints.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No active sprint.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {sprints.map(({ project, sprint }) => (
                <li key={sprint!.id}>
                  <Link href={`/projects/${project.id}/board`} className="font-medium underline">
                    {project.key} · {sprint!.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </section>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OverviewContent />
    </Suspense>
  );
}
