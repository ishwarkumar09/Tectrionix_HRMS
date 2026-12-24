import { Suspense } from "react";
import { ReportingTree } from "@/components/teams/reporting-tree";
import { TeamCreateForm } from "@/components/teams/team-forms";
import { TeamTree } from "@/components/teams/team-tree";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listActiveEmployeesForTeams, listMemberDirectory, listTeams } from "@/db/queries/teams";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { buildReportingTree, buildTeamTree } from "@/lib/team-hierarchy";

async function TeamsContent() {
  const access = await requirePageAccess(["projects.read", "employees.read_all", "users.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view teams." />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "employees.manage");
  const [teams, people, directory] = await Promise.all([
    listTeams(),
    listActiveEmployeesForTeams(),
    listMemberDirectory(),
  ]);
  const teamOptions = teams.map((team) => ({ id: team.id, label: team.name }));
  const peopleOptions = people.map((person) => ({
    id: person.id,
    label: `${person.firstName} ${person.lastName} · ${person.employeeCode}`,
  }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Teams"
        description="Team hierarchy, leads, membership, and reporting lines."
        actions={canManage ? <TeamCreateForm teams={teamOptions} people={peopleOptions} /> : null}
      />
      <article className="space-y-3">
        <h2 className="text-sm font-medium text-muted">Team hierarchy</h2>
        {teams.length === 0 ? (
          <EmptyState
            title="No teams yet"
            description="Create a team, then nest child teams under it."
          />
        ) : (
          <TeamTree nodes={buildTeamTree(teams)} canManage={canManage} />
        )}
      </article>
      <article className="space-y-3">
        <h2 className="text-sm font-medium text-muted">Reporting lines</h2>
        {directory.length === 0 ? (
          <EmptyState title="No people yet" description="Add members to build the reporting tree." />
        ) : (
          <ReportingTree
            nodes={buildReportingTree(
              directory.map((person) => ({
                id: person.id,
                managerId: person.managerId,
                name: person.name,
              })),
            )}
          />
        )}
      </article>
    </section>
  );
}

export default function TeamsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamsContent />
    </Suspense>
  );
}
