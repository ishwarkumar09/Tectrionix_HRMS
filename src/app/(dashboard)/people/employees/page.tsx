import { Suspense } from "react";
import Link from "next/link";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listActiveDesignations } from "@/db/queries/designations";
import {
  listEmployeeOptions,
  listEmployees,
} from "@/db/queries/employees";
import { canManageEmployees } from "@/lib/employee-access";
import { getViewerEmployeeScope } from "@/lib/employee-viewer";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";
import { employeeListQuerySchema } from "@/lib/validators/employees";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function EmployeesContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const access = await requirePageAccess([
    "employees.read_all",
    "employees.read_team",
    "employees.manage",
  ]);

  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You can open your own profile from My Profile."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const parsed = employeeListQuerySchema.safeParse({
    q: firstValue(raw.q) ?? "",
    departmentId: firstValue(raw.departmentId) || undefined,
    designationId: firstValue(raw.designationId) || undefined,
    managerId: firstValue(raw.managerId) || undefined,
    employmentStatus: firstValue(raw.employmentStatus) || undefined,
    workLocation: firstValue(raw.workLocation) || undefined,
    page: firstValue(raw.page) ?? "1",
  });
  const filters = parsed.success
    ? parsed.data
    : employeeListQuerySchema.parse({});

  const scope = await getViewerEmployeeScope(access.user);
  const [result, departments, designations, managers] = await Promise.all([
    listEmployees({ ...filters, visibleIds: scope.visibleIds }),
    listActiveDepartments(),
    listActiveDesignations(),
    listEmployeeOptions(scope.visibleIds),
  ]);

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const canManage = canManageEmployees(access.user);

  function pageHref(page: number) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.departmentId) params.set("departmentId", filters.departmentId);
    if (filters.designationId) params.set("designationId", filters.designationId);
    if (filters.managerId) params.set("managerId", filters.managerId);
    if (filters.employmentStatus) {
      params.set("employmentStatus", filters.employmentStatus);
    }
    if (filters.workLocation) params.set("workLocation", filters.workLocation);
    params.set("page", String(page));
    return `/people/employees?${params.toString()}`;
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Employees"
        description="Search, filter, and manage employee records."
        actions={
          canManage ? (
            <Link
              href="/people/employees/new"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Add employee
            </Link>
          ) : null
        }
      />
      <form>
        <FilterBar>
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Search name, code, or email"
            className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm sm:max-w-xs"
          />
          <select
            name="departmentId"
            defaultValue={filters.departmentId ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <select
            name="designationId"
            defaultValue={filters.designationId ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All designations</option>
            {designations.map((designation) => (
              <option key={designation.id} value={designation.id}>
                {designation.name}
              </option>
            ))}
          </select>
          <select
            name="managerId"
            defaultValue={filters.managerId ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All managers</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {employeeDisplayName(manager)}
              </option>
            ))}
          </select>
          <select
            name="employmentStatus"
            defaultValue={filters.employmentStatus ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="ON_LEAVE">ON_LEAVE</option>
            <option value="INACTIVE">INACTIVE</option>
            <option value="TERMINATED">TERMINATED</option>
          </select>
          <select
            name="workLocation"
            defaultValue={filters.workLocation ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All locations</option>
            <option value="OFFICE">OFFICE</option>
            <option value="REMOTE">REMOTE</option>
            <option value="HYBRID">HYBRID</option>
            <option value="OTHER">OTHER</option>
          </select>
          <button
            type="submit"
            className="rounded-lg border border-border px-3 py-2 text-sm"
          >
            Apply
          </button>
        </FilterBar>
      </form>
      <DataTable
        rows={result.rows}
        getRowKey={(row) => row.id}
        emptyTitle="No employees found"
        emptyDescription="Create an employee record to start building the directory."
        columns={[
          {
            key: "code",
            header: "Code",
            render: (row) => (
              <Link href={`/people/employees/${row.id}`} className="underline">
                {row.employeeCode}
              </Link>
            ),
          },
          {
            key: "name",
            header: "Name",
            render: (row) => employeeDisplayName(row),
          },
          { key: "email", header: "Email", render: (row) => row.workEmail },
          {
            key: "department",
            header: "Department",
            render: (row) => row.departmentName ?? "—",
          },
          {
            key: "designation",
            header: "Designation",
            render: (row) => row.designationName ?? "—",
          },
          {
            key: "status",
            header: "Status",
            render: (row) => row.employmentStatus,
          },
        ]}
      />
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <p>
          {result.total} employee{result.total === 1 ? "" : "s"}
        </p>
        <div className="flex gap-2">
          {result.page > 1 ? (
            <Link href={pageHref(result.page - 1)} className="underline">
              Previous
            </Link>
          ) : null}
          <span>
            Page {result.page} of {totalPages}
          </span>
          {result.page < totalPages ? (
            <Link href={pageHref(result.page + 1)} className="underline">
              Next
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default function EmployeesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading employees...</p>}>
      <EmployeesContent searchParams={searchParams} />
    </Suspense>
  );
}
