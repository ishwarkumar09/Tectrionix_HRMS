import { Suspense } from "react";
import { OrgChartTree } from "@/components/employees/org-chart-tree";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { listOrgChartEmployees } from "@/db/queries/employees";
import { getViewerEmployeeScope } from "@/lib/employee-viewer";
import { requirePageAccess } from "@/lib/page-access";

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

  const queryValue = (await searchParams).q;
  const query = typeof queryValue === "string" ? queryValue : "";
  const scope = await getViewerEmployeeScope(access.user);
  const employees = await listOrgChartEmployees(scope.visibleIds);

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
            className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm sm:max-w-xs"
          />
          <button
            type="submit"
            className="rounded-lg border border-border px-3 py-2 text-sm"
          >
            Search
          </button>
        </FilterBar>
      </form>
      {employees.length === 0 ? (
        <EmptyState
          title="No organization chart yet"
          description="Employee records and manager assignments will appear here."
        />
      ) : (
        <OrgChartTree employees={employees} query={query} />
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
    <Suspense fallback={<p className="text-sm text-muted">Loading organization chart...</p>}>
      <OrgChartContent searchParams={searchParams} />
    </Suspense>
  );
}
