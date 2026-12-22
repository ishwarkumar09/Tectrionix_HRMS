import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { listActiveDepartments } from "@/db/queries/departments";
import { listActiveDesignations } from "@/db/queries/designations";
import { listEmployeeOptions, listEmployees } from "@/db/queries/employees";
import { listOffices } from "@/db/queries/org-structure";
import { hasPermission } from "@/lib/permission-check";
import { EMPLOYMENT_TYPES, employeeDisplayName } from "@/lib/hrms-constants";
import { employmentTypeLabel } from "@/lib/status-labels";
import { canManageEmployees } from "@/lib/employee-access";
import { getViewerEmployeeScope } from "@/lib/employee-viewer";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { employmentStatusLabel, workLocationLabel } from "@/lib/status-labels";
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
    employmentType: firstValue(raw.employmentType) || undefined,
    workLocation: firstValue(raw.workLocation) || undefined,
    officeId: firstValue(raw.officeId) || undefined,
    joinedFrom: firstValue(raw.joinedFrom) || undefined,
    joinedTo: firstValue(raw.joinedTo) || undefined,
    page: firstValue(raw.page) ?? "1",
  });
  const filters = parsed.success ? parsed.data : employeeListQuerySchema.parse({});
  const dateFormat = await getOrganizationDateFormat();
  const scope = await getViewerEmployeeScope(access.user);
  const [result, departments, designations, managers, offices] = await Promise.all([
    listEmployees({ ...filters, visibleIds: scope.visibleIds }),
    listActiveDepartments(),
    listActiveDesignations(),
    listEmployeeOptions(scope.visibleIds),
    listOffices(),
  ]);

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const canManage = canManageEmployees(access.user);
  const hasFilters = Boolean(
    filters.q ||
      filters.departmentId ||
      filters.designationId ||
      filters.managerId ||
      filters.employmentStatus ||
      filters.employmentType ||
      filters.workLocation ||
      filters.officeId ||
      filters.joinedFrom ||
      filters.joinedTo,
  );

  function pageHref(page: number) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.departmentId) params.set("departmentId", filters.departmentId);
    if (filters.designationId) params.set("designationId", filters.designationId);
    if (filters.managerId) params.set("managerId", filters.managerId);
    if (filters.employmentStatus) params.set("employmentStatus", filters.employmentStatus);
    if (filters.employmentType) params.set("employmentType", filters.employmentType);
    if (filters.workLocation) params.set("workLocation", filters.workLocation);
    if (filters.officeId) params.set("officeId", filters.officeId);
    if (filters.joinedFrom) params.set("joinedFrom", filters.joinedFrom);
    if (filters.joinedTo) params.set("joinedTo", filters.joinedTo);
    params.set("page", String(page));
    return `/people/employees?${params.toString()}`;
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Employees"
        description="Search, filter, and manage employee records."
        actions={
          <div className="flex flex-wrap gap-2">
            {hasPermission(access.user, "employees.export") ? (
              <a
                href={`/api/employees/export?${new URLSearchParams(
                  Object.entries({
                    q: filters.q,
                    departmentId: filters.departmentId ?? "",
                    designationId: filters.designationId ?? "",
                    managerId: filters.managerId ?? "",
                    employmentStatus: filters.employmentStatus ?? "",
                    employmentType: filters.employmentType ?? "",
                    workLocation: filters.workLocation ?? "",
                    officeId: filters.officeId ?? "",
                    joinedFrom: filters.joinedFrom ?? "",
                    joinedTo: filters.joinedTo ?? "",
                  }).filter(([, value]) => value),
                ).toString()}`}
                className={buttonClassName({ variant: "secondary" })}
              >
                Export CSV
              </a>
            ) : null}
            {canManage ? (
              <Link href="/people/employees/new" className={buttonClassName()}>
                Add employee
              </Link>
            ) : null}
          </div>
        }
      />
      <form>
        <FilterBar>
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Search name, code, or email"
            aria-label="Search employees"
            className={filterControlClassName}
          />
          <select name="departmentId" defaultValue={filters.departmentId ?? ""} aria-label="Department" className={filterControlClassName}>
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <select name="designationId" defaultValue={filters.designationId ?? ""} aria-label="Designation" className={filterControlClassName}>
            <option value="">All designations</option>
            {designations.map((designation) => (
              <option key={designation.id} value={designation.id}>
                {designation.name}
              </option>
            ))}
          </select>
          <select name="managerId" defaultValue={filters.managerId ?? ""} aria-label="Manager" className={filterControlClassName}>
            <option value="">All managers</option>
            {managers.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {employeeDisplayName(manager)}
              </option>
            ))}
          </select>
          <select name="employmentStatus" defaultValue={filters.employmentStatus ?? ""} aria-label="Employment status" className={filterControlClassName}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_LEAVE">On leave</option>
            <option value="INACTIVE">Inactive</option>
            <option value="RESIGNED">Resigned</option>
            <option value="TERMINATED">Terminated</option>
          </select>
          <select name="employmentType" defaultValue={filters.employmentType ?? ""} aria-label="Employment type" className={filterControlClassName}>
            <option value="">All types</option>
            {EMPLOYMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {employmentTypeLabel(type)}
              </option>
            ))}
          </select>
          <select name="officeId" defaultValue={filters.officeId ?? ""} aria-label="Office" className={filterControlClassName}>
            <option value="">All offices</option>
            {offices.map((office) => (
              <option key={office.id} value={office.id}>
                {office.name}
              </option>
            ))}
          </select>
          <input type="date" name="joinedFrom" defaultValue={filters.joinedFrom ?? ""} aria-label="Joined from" className={filterControlClassName} />
          <input type="date" name="joinedTo" defaultValue={filters.joinedTo ?? ""} aria-label="Joined to" className={filterControlClassName} />
          <select name="workLocation" defaultValue={filters.workLocation ?? ""} aria-label="Work location" className={filterControlClassName}>
            <option value="">All locations</option>
            <option value="OFFICE">Office</option>
            <option value="REMOTE">Remote</option>
            <option value="HYBRID">Hybrid</option>
            <option value="OTHER">Other</option>
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      <DataTable
        tableId="employees"
        rows={result.rows}
        getRowKey={(row) => row.id}
        emptyTitle={hasFilters ? "No matching employees" : "No employees found"}
        emptyDescription={
          hasFilters
            ? "Try a different search or clear the current filters."
            : "Create an employee record to start building the directory."
        }
        emptyAction={
          canManage && !hasFilters ? (
            <Link href="/people/employees/new" className={buttonClassName()}>
              Add employee
            </Link>
          ) : null
        }
        enableSearch={false}
        serverPagination={{
          page: result.page,
          totalPages,
          total: result.total,
          pageSize: result.pageSize,
          previousHref: result.page > 1 ? pageHref(result.page - 1) : undefined,
          nextHref: result.page < totalPages ? pageHref(result.page + 1) : undefined,
        }}
        columns={[
          {
            key: "name",
            header: "Employee",
            hideable: false,
            render: (row) => (
              <Link href={`/people/employees/${row.id}`}>
                <PersonCell name={employeeDisplayName(row)} secondary={row.employeeCode} />
              </Link>
            ),
            sortValue: (row) => employeeDisplayName(row),
          },
          { key: "email", header: "Email", render: (row) => row.workEmail, sortValue: (row) => row.workEmail },
          {
            key: "department",
            header: "Department",
            render: (row) => row.departmentName ?? "Not assigned",
            sortValue: (row) => row.departmentName ?? "",
          },
          {
            key: "designation",
            header: "Designation",
            render: (row) => row.designationName ?? "Not assigned",
            sortValue: (row) => row.designationName ?? "",
          },
          {
            key: "location",
            header: "Location",
            render: (row) => workLocationLabel(row.workLocation),
            sortValue: (row) => row.workLocation,
          },
          {
            key: "joined",
            header: "Joined",
            render: (row) => formatDate(row.joiningDate, dateFormat),
            sortValue: (row) => row.joiningDate,
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{employmentStatusLabel(row.employmentStatus)}</Badge>,
            sortValue: (row) => row.employmentStatus,
          },
        ]}
      />
    </section>
  );
}

export default function EmployeesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EmployeesContent searchParams={searchParams} />
    </Suspense>
  );
}
