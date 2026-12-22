import Link from "next/link";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { employmentStatusLabel } from "@/lib/status-labels";

export type OrgChartNode = {
  id: string;
  managerId: string | null;
  firstName: string;
  lastName: string;
  employeeCode: string;
  employmentStatus: string;
  departmentId?: string | null;
  departmentName: string | null;
  designationName: string | null;
};

export function OrgChartTree({
  employees,
  query,
}: {
  employees: OrgChartNode[];
  query: string;
}) {
  const visibleIds = new Set(employees.map((employee) => employee.id));
  const children = new Map<string | null, OrgChartNode[]>();

  for (const employee of employees) {
    const parentId =
      employee.managerId && visibleIds.has(employee.managerId)
        ? employee.managerId
        : null;
    const group = children.get(parentId) ?? [];
    group.push(employee);
    children.set(parentId, group);
  }

  const roots = children.get(null) ?? [];
  const normalized = query.trim().toLowerCase();

  return (
    <ul className="space-y-3">
      {roots.map((employee) => (
        <OrgChartItem
          key={employee.id}
          employee={employee}
          childrenMap={children}
          query={normalized}
        />
      ))}
    </ul>
  );
}

function OrgChartItem({
  employee,
  childrenMap,
  query,
}: {
  employee: OrgChartNode;
  childrenMap: Map<string | null, OrgChartNode[]>;
  query: string;
}) {
  const reports = childrenMap.get(employee.id) ?? [];
  const haystack =
    `${employee.firstName} ${employee.lastName} ${employee.employeeCode}`.toLowerCase();
  const matches = query.length === 0 || haystack.includes(query);
  const childMatches = reports.some((report) =>
    subtreeMatches(report, childrenMap, query),
  );

  if (!matches && !childMatches) {
    return null;
  }

  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <Link href={`/people/employees/${employee.id}`} className="block">
        <p className="font-medium text-foreground">
          {employeeDisplayName(employee)}
        </p>
        <p className="text-sm text-muted-foreground">
          {employee.employeeCode}
          {employee.designationName ? ` · ${employee.designationName}` : ""}
          {employee.departmentName ? ` · ${employee.departmentName}` : ""}
          {` · ${employmentStatusLabel(employee.employmentStatus)}`}
        </p>
      </Link>
      {reports.length > 0 ? (
        <ul className="mt-3 space-y-3 border-l border-border pl-4">
          {reports.map((report) => (
            <OrgChartItem
              key={report.id}
              employee={report}
              childrenMap={childrenMap}
              query={query}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function subtreeMatches(
  employee: OrgChartNode,
  childrenMap: Map<string | null, OrgChartNode[]>,
  query: string,
): boolean {
  if (query.length === 0) {
    return true;
  }
  const haystack =
    `${employee.firstName} ${employee.lastName} ${employee.employeeCode}`.toLowerCase();
  if (haystack.includes(query)) {
    return true;
  }
  return (childrenMap.get(employee.id) ?? []).some((report) =>
    subtreeMatches(report, childrenMap, query),
  );
}
