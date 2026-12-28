import { Suspense } from "react";
import Link from "next/link";
import { InviteMemberForm } from "@/components/members/invite-member-form";
import { MemberActions } from "@/components/members/member-actions";
import { MemberCreateForm } from "@/components/members/member-create-form";
import { MemberEditForm } from "@/components/members/member-edit-form";
import { PendingInvites } from "@/components/members/pending-invites";
import { MemberReportingForm } from "@/components/teams/team-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listPendingInvites } from "@/db/queries/invites";
import { listMemberDirectory } from "@/db/queries/teams";
import { isInactiveEmploymentStatus } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { employmentStatusLabel } from "@/lib/status-labels";

async function MembersContent() {
  const access = await requirePageAccess(["employees.read_all", "employees.manage", "users.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Only administrators can manage members." />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "employees.manage");
  const [members, invites] = await Promise.all([
    listMemberDirectory({ includeInactive: canManage }),
    canManage ? listPendingInvites() : Promise.resolve([]),
  ]);
  const peopleOptions = members
    .filter((member) => !isInactiveEmploymentStatus(member.employmentStatus))
    .map((member) => ({
      id: member.id,
      label: `${member.name} · ${member.employeeCode}`,
    }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Members"
        description="Invite people to the portal, then add them to teams and projects. Deactivated members stay listed so you can activate or delete them."
        actions={
          <>
            {canManage ? <InviteMemberForm /> : null}
            {canManage ? <MemberCreateForm /> : null}
            {canManage ? <MemberReportingForm people={peopleOptions} /> : null}
            <Link href="/teams" className="text-sm underline">
              Open teams
            </Link>
          </>
        }
      />
      {canManage ? <PendingInvites invites={invites} /> : null}
      <DataTable
        tableId="members"
        rows={members}
        getRowKey={(row) => row.userId}
        emptyTitle="No members yet"
        emptyDescription="Invite a member so they can join a project."
        searchPlaceholder="Search name, code, team, manager, or status"
        columns={[
          {
            key: "name",
            header: "Name",
            hideable: false,
            render: (row) => row.name,
            searchValue: (row) =>
              `${row.name} ${row.employeeCode} ${row.workEmail} ${row.managerName ?? ""} ${row.employmentStatus} ${row.teams.map((team) => team.name).join(" ")}`,
            sortValue: (row) => row.name,
          },
          { key: "code", header: "Code", render: (row) => row.employeeCode },
          { key: "email", header: "Email", render: (row) => row.workEmail },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge tone={isInactiveEmploymentStatus(row.employmentStatus) ? "danger" : "neutral"}>
                {employmentStatusLabel(row.employmentStatus)}
              </Badge>
            ),
            searchValue: (row) => employmentStatusLabel(row.employmentStatus),
            sortValue: (row) => row.employmentStatus,
          },
          {
            key: "manager",
            header: "Reports to",
            render: (row) => row.managerName ?? "No manager",
            searchValue: (row) => row.managerName ?? "",
          },
          {
            key: "teams",
            header: "Teams",
            render: (row) =>
              row.teams.length === 0 ? (
                "No team"
              ) : (
                <span className="flex flex-wrap gap-2">
                  {row.teams.map((team) => (
                    <Link key={team.id} href={`/teams/${team.id}`} className="underline">
                      {team.name}
                    </Link>
                  ))}
                </span>
              ),
            searchValue: (row) => row.teams.map((team) => team.name).join(" "),
          },
          ...(canManage
            ? [
                {
                  key: "edit",
                  header: "Edit",
                  hideable: false,
                  render: (row: (typeof members)[number]) => (
                    <MemberEditForm
                      employeeId={row.id}
                      firstName={row.firstName}
                      lastName={row.lastName}
                      workEmail={row.workEmail}
                      managerId={row.managerId}
                      people={peopleOptions}
                    />
                  ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  hideable: false,
                  render: (row: (typeof members)[number]) => (
                    <MemberActions
                      employeeId={row.id}
                      name={row.name}
                      employmentStatus={row.employmentStatus}
                      isSelf={row.userId === access.user.id}
                    />
                  ),
                },
              ]
            : []),
        ]}
      />
    </section>
  );
}

export default function MembersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MembersContent />
    </Suspense>
  );
}
