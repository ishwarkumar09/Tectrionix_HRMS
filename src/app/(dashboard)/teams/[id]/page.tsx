import { Suspense } from "react";
import Link from "next/link";
import {
  RemoveTeamMemberButton,
  TeamMemberForm,
  TeamSettingsForm,
} from "@/components/teams/team-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listTeamAttendanceForDate } from "@/db/queries/attendance";
import {
  getTeamById,
  listActiveEmployeesForTeams,
  listTeamMembers,
  listTeams,
} from "@/db/queries/teams";
import { attendanceStatusLabel } from "@/lib/attendance";
import { getLocalWorkDate } from "@/lib/dates";
import { getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function TeamDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string | string[] }>;
}) {
  const access = await requirePageAccess(["projects.read", "employees.read_all", "users.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view teams." />
      </section>
    );
  }

  const { id } = await params;
  const query = await searchParams;
  const editRequested = (Array.isArray(query.edit) ? query.edit[0] : query.edit) === "1";
  const team = await getTeamById(id);
  if (!team || !team.isActive) {
    return (
      <section className="space-y-6">
        <PageHeader title="Team not found" />
        <EmptyState title="No team" description="This team does not exist or is archived." />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "employees.manage");
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const [teams, people, members, attendance] = await Promise.all([
    listTeams(),
    listActiveEmployeesForTeams(),
    listTeamMembers(team.id),
    listTeamAttendanceForDate(today),
  ]);
  const parent = team.parentTeamId
    ? teams.find((row) => row.id === team.parentTeamId)
    : null;
  const children = teams.filter((row) => row.parentTeamId === team.id);
  const lead = members.find((member) => member.employeeId === team.leadEmployeeId);
  const peopleOptions = people.map((person) => ({
    id: person.id,
    label: `${person.firstName} ${person.lastName} · ${person.employeeCode}`,
  }));
  const attendanceByEmployee = new Map(attendance.map((row) => [row.employeeId, row]));

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Teams"
        title={team.name}
        description={team.description ?? "No description"}
        actions={
          <>
            {canManage ? (
              <TeamSettingsForm
                teamId={team.id}
                name={team.name}
                description={team.description}
                parentTeamId={team.parentTeamId}
                leadEmployeeId={team.leadEmployeeId}
                teams={teams.map((row) => ({ id: row.id, label: row.name }))}
                people={peopleOptions}
                defaultOpen={editRequested}
              />
            ) : null}
            {canManage ? <TeamMemberForm teamId={team.id} people={peopleOptions} /> : null}
            <Link href="/teams" className="text-sm underline">
              Back to teams
            </Link>
          </>
        }
      />
      <div className="grid gap-4 md:grid-cols-3">
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Parent team</h2>
          <p className="mt-2 text-sm">
            {parent ? (
              <Link href={`/teams/${parent.id}`} className="underline">
                {parent.name}
              </Link>
            ) : (
              "Top-level team"
            )}
          </p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Team lead</h2>
          <p className="mt-2 text-sm">
            {lead ? `${lead.firstName} ${lead.lastName}` : "No lead yet"}
          </p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Members</h2>
          <p className="mt-2 text-2xl font-semibold">{members.length}</p>
        </article>
      </div>
      <article className="space-y-3">
        <h2 className="text-sm font-medium text-muted">Members</h2>
        {members.length === 0 ? (
          <EmptyState title="No members yet" description="Add people to this team." />
        ) : (
          <ul className="space-y-2">
            {members.map((member) => {
              const todayAttendance = attendanceByEmployee.get(member.employeeId);
              return (
                <li
                  key={member.employeeId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3"
                >
                  <div>
                    <p className="font-medium">
                      {member.firstName} {member.lastName}
                    </p>
                    <p className="text-sm text-muted-foreground">{member.employeeCode}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>
                      {todayAttendance
                        ? attendanceStatusLabel(todayAttendance.status, todayAttendance.checkedIn)
                        : "Not checked in"}
                    </Badge>
                    <Badge>{member.role === "LEAD" ? "Lead" : "Member"}</Badge>
                    {canManage ? (
                      <RemoveTeamMemberButton teamId={team.id} employeeId={member.employeeId} />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>
      <article className="space-y-3">
        <h2 className="text-sm font-medium text-muted">Child teams</h2>
        {children.length === 0 ? (
          <p className="text-sm text-muted-foreground">No child teams.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {children.map((child) => (
              <li key={child.id}>
                <Link href={`/teams/${child.id}`} className="font-medium underline">
                  {child.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

export default function TeamDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
