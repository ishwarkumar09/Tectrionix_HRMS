import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { OrgChartTree } from "@/components/employees/org-chart-tree";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listOrgChartEmployees } from "@/db/queries/employees";
import { EMPLOYMENT_STATUSES } from "@/lib/hrms-constants";
import { employmentStatusLabel } from "@/lib/status-labels";
import { getViewerEmployeeScope } from "@/lib/employee-viewer";
import { requirePageAccess } from "@/lib/page-access";

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function withAncestors<T extends { id: string; managerId: string | null }>(
  employees: T[],
  matchedIds: Set<string>,
) {
  const byId = new Map(employees.map((employee) => [employee.id, employee]));
  const keep = new Set(matchedIds);
  for (const id of matchedIds) {
    let current = byId.get(id);
    while (current?.managerId && byId.has(current.managerId) && !keep.has(current.managerId)) {
      keep.add(current.managerId);
      current = byId.get(current.managerId);
    }
  }
  return employees.filter((employee) => keep.has(employee.id));
}

async function OrgChartContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const access = await requirePageAccess([
    "employees.read_all",
    "employees.read_team",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view the organization chart."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const query = firstValue(raw.q) ?? "";
  const departmentId = firstValue(raw.departmentId) ?? "";
  const employmentStatus = firstValue(raw.employmentStatus) ?? "";
  const validStatus = EMPLOYMENT_STATUSES.includes(
    employmentStatus as (typeof EMPLOYMENT_STATUSES)[number],
  )
    ? employmentStatus
    : "";
  const scope = await getViewerEmployeeScope(access.user);
  const [employees, departments] = await Promise.all([
    listOrgChartEmployees(scope.visibleIds),
    listActiveDepartments(),
  ]);
  const matched = employees.filter((employee) => {
    if (departmentId && employee.departmentId !== departmentId) {
      return false;
    }
    if (validStatus && employee.employmentStatus !== validStatus) {
      return false;
    }
    return true;
  });
  const visibleEmployees =
    departmentId || validStatus
      ? withAncestors(employees, new Set(matched.map((employee) => employee.id)))
      : employees;

  return (
    <section className="space-y-6">
      <PageHeader
        title="Organization chart"
        description="Manager and reporting relationships from live employee records."
      />
      <form>
        <FilterBar>
          <input
            name="q"
            defaultValue={query}
            placeholder="Search employees"
            aria-label="Search employees"
            className={`${filterControlClassName} w-full sm:max-w-xs`}
          />
          <select
            name="departmentId"
            defaultValue={departmentId}
            aria-label="Department"
            className={filterControlClassName}
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <select
            name="employmentStatus"
            defaultValue={validStatus}
            aria-label="Employment status"
            className={filterControlClassName}
          >
            <option value="">All statuses</option>
            {EMPLOYMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {employmentStatusLabel(status)}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      {visibleEmployees.length === 0 ? (
        <EmptyState
          title="No organization chart yet"
          description="Employee records and manager assignments will appear here."
        />
      ) : (
        <OrgChartTree employees={visibleEmployees} query={query} />
      )}
    </section>
  );
}

export default function OrgChartPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrgChartContent searchParams={searchParams} />
    </Suspense>
  );
}
