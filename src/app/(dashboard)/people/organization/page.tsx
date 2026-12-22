import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { OrgActiveToggle, OrgCreateForm } from "@/components/organization/structure-forms";
import { listActiveDepartments } from "@/db/queries/departments";
import { listEmployeeOptions } from "@/db/queries/employees";
import {
  listBusinessUnits,
  listCostCenters,
  listJobGrades,
  listJobLevels,
  listLegalEntities,
  listOffices,
  listOrgTeams,
} from "@/db/queries/org-structure";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";
import { activeLabel } from "@/lib/status-labels";
import { hasPermission } from "@/lib/permission-check";

async function OrganizationContent() {
  const access = await requirePageAccess(["organization.manage", "employees.read_all"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Organization structure is limited to authorized HR and administrators."
        />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "organization.manage");
  const [entities, offices, units, centers, grades, levels, teams, departments, employees] =
    await Promise.all([
      listLegalEntities(),
      listOffices(),
      listBusinessUnits(),
      listCostCenters(),
      listJobGrades(),
      listJobLevels(),
      listOrgTeams(),
      listActiveDepartments(),
      listEmployeeOptions(),
    ]);

  return (
    <section className="space-y-8">
      <PageHeader
        title="Organization structure"
        description="Maintain legal entities, offices, grades, cost centers, and teams. Existing departments and designations stay in place."
      />

      <OrgSection
        title="Legal entities"
        canManage={canManage}
        form={<OrgCreateForm kind="legal_entity" />}
        rows={entities}
        columns={[
          { key: "name", header: "Name", render: (row) => row.name, sortValue: (row) => row.name },
          { key: "code", header: "Code", render: (row) => row.code },
          { key: "country", header: "Country", render: (row) => row.country },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{activeLabel(row.isActive)}</Badge>,
          },
          ...(canManage
            ? [
                {
                  key: "actions",
                  header: "Actions",
                  sortable: false,
                  render: (row: (typeof entities)[number]) => (
                    <OrgActiveToggle kind="legal_entity" id={row.id} isActive={row.isActive} />
                  ),
                },
              ]
            : []),
        ]}
      />

      <OrgSection
        title="Offices"
        canManage={canManage}
        form={
          <OrgCreateForm
            kind="office"
            legalEntities={entities.map((item) => ({ id: item.id, label: item.name }))}
          />
        }
        rows={offices}
        columns={[
          { key: "name", header: "Office", render: (row) => row.name, sortValue: (row) => row.name },
          { key: "code", header: "Code", render: (row) => row.code },
          { key: "entity", header: "Legal entity", render: (row) => row.legalEntityName ?? "None" },
          { key: "city", header: "City", render: (row) => row.city ?? "—" },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{activeLabel(row.isActive)}</Badge>,
          },
          ...(canManage
            ? [
                {
                  key: "actions",
                  header: "Actions",
                  sortable: false,
                  render: (row: (typeof offices)[number]) => (
                    <OrgActiveToggle kind="office" id={row.id} isActive={row.isActive} />
                  ),
                },
              ]
            : []),
        ]}
      />

      <OrgSection
        title="Business units"
        canManage={canManage}
        form={<OrgCreateForm kind="business_unit" />}
        rows={units}
        columns={namedColumns(canManage, "business_unit")}
      />
      <OrgSection
        title="Cost centers"
        canManage={canManage}
        form={<OrgCreateForm kind="cost_center" />}
        rows={centers}
        columns={namedColumns(canManage, "cost_center")}
      />
      <OrgSection
        title="Job grades"
        canManage={canManage}
        form={<OrgCreateForm kind="job_grade" />}
        rows={grades}
        columns={[
          ...namedColumns(canManage, "job_grade"),
        ]}
      />
      <OrgSection
        title="Job levels"
        canManage={canManage}
        form={<OrgCreateForm kind="job_level" />}
        rows={levels}
        columns={namedColumns(canManage, "job_level")}
      />
      <OrgSection
        title="Teams"
        canManage={canManage}
        form={
          <OrgCreateForm
            kind="org_team"
            departments={departments.map((item) => ({ id: item.id, label: item.name }))}
            employees={employees.map((item) => ({
              id: item.id,
              label: `${employeeDisplayName(item)} (${item.employeeCode})`,
            }))}
          />
        }
        rows={teams}
        columns={[
          { key: "name", header: "Team", render: (row) => row.name, sortValue: (row) => row.name },
          { key: "department", header: "Department", render: (row) => row.departmentName ?? "None" },
          {
            key: "lead",
            header: "Lead",
            render: (row) =>
              row.leadFirstName ? `${row.leadFirstName} ${row.leadLastName}` : "Unassigned",
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{activeLabel(row.isActive)}</Badge>,
          },
          ...(canManage
            ? [
                {
                  key: "actions",
                  header: "Actions",
                  sortable: false,
                  render: (row: (typeof teams)[number]) => (
                    <OrgActiveToggle kind="org_team" id={row.id} isActive={row.isActive} />
                  ),
                },
              ]
            : []),
        ]}
      />
    </section>
  );
}

function namedColumns(
  canManage: boolean,
  kind: "business_unit" | "cost_center" | "job_grade" | "job_level",
) {
  return [
    {
      key: "name",
      header: "Name",
      render: (row: { name: string }) => row.name,
      sortValue: (row: { name: string }) => row.name,
    },
    { key: "code", header: "Code", render: (row: { code: string }) => row.code },
    {
      key: "status",
      header: "Status",
      render: (row: { isActive: boolean }) => <Badge>{activeLabel(row.isActive)}</Badge>,
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "Actions",
            sortable: false,
            render: (row: { id: string; isActive: boolean }) => (
              <OrgActiveToggle kind={kind} id={row.id} isActive={row.isActive} />
            ),
          },
        ]
      : []),
  ];
}

function OrgSection<T extends { id: string }>({
  title,
  canManage,
  form,
  rows,
  columns,
}: {
  title: string;
  canManage: boolean;
  form: React.ReactNode;
  rows: T[];
  columns: Array<{
    key: string;
    header: string;
    render: (row: T) => React.ReactNode;
    sortValue?: (row: T) => string | number;
    sortable?: boolean;
  }>;
}) {
  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold">{title}</h2>
      {canManage ? form : null}
      <DataTable
        tableId={`org-${title}`}
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle={`No ${title.toLowerCase()} yet`}
        emptyDescription={`Add ${title.toLowerCase()} to complete the organization structure.`}
        searchPlaceholder={`Search ${title.toLowerCase()}`}
        columns={columns}
      />
    </section>
  );
}

export default function OrganizationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrganizationContent />
    </Suspense>
  );
}
