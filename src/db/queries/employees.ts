import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import {
  departments,
  designations,
  employees,
  roleDefinitions,
  user,
  userRoles,
} from "@/db/schema";
import type { ManagerLink } from "@/lib/manager-hierarchy";

export const EMPLOYEE_PAGE_SIZE = 20;

export type EmployeeListFilters = {
  q?: string;
  departmentId?: string;
  designationId?: string;
  managerId?: string;
  employmentStatus?: string;
  employmentType?: string;
  workLocation?: string;
  officeId?: string;
  joinedFrom?: string;
  joinedTo?: string;
  page?: number;
  visibleIds?: Set<string> | null;
};

export async function getEmployeeRecord(id: string) {
  const [row] = await db
    .select()
    .from(employees)
    .where(eq(employees.id, id))
    .limit(1);
  return row ?? null;
}

export async function getEmployeeByUserId(userId: string) {
  const [row] = await db
    .select()
    .from(employees)
    .where(eq(employees.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function listManagerLinks(): Promise<ManagerLink[]> {
  return db
    .select({
      id: employees.id,
      managerId: employees.managerId,
    })
    .from(employees);
}

export async function listEmployeeOptions(visibleIds?: Set<string> | null) {
  const filters: SQL[] = [];
  if (visibleIds) {
    if (visibleIds.size === 0) {
      return [];
    }
    filters.push(inArray(employees.id, [...visibleIds]));
  }

  return db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(asc(employees.firstName), asc(employees.lastName));
}

export async function listEmployeeCodes() {
  const rows = await db
    .select({ employeeCode: employees.employeeCode })
    .from(employees);
  return rows.map((row) => row.employeeCode);
}

export async function listEmployees(filters: EmployeeListFilters) {
  const page = filters.page ?? 1;
  const conditions: SQL[] = [];

  if (filters.visibleIds) {
    if (filters.visibleIds.size === 0) {
      return { rows: [], total: 0, page, pageSize: EMPLOYEE_PAGE_SIZE };
    }
    conditions.push(inArray(employees.id, [...filters.visibleIds]));
  }

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(employees.firstName, pattern),
        ilike(employees.lastName, pattern),
        ilike(employees.employeeCode, pattern),
        ilike(employees.workEmail, pattern),
      )!,
    );
  }

  if (filters.departmentId) {
    conditions.push(eq(employees.departmentId, filters.departmentId));
  }
  if (filters.designationId) {
    conditions.push(eq(employees.designationId, filters.designationId));
  }
  if (filters.managerId) {
    conditions.push(eq(employees.managerId, filters.managerId));
  }
  if (filters.employmentStatus) {
    conditions.push(eq(employees.employmentStatus, filters.employmentStatus));
  }
  if (filters.employmentType) {
    conditions.push(eq(employees.employmentType, filters.employmentType));
  }
  if (filters.workLocation) {
    conditions.push(eq(employees.workLocation, filters.workLocation));
  }
  if (filters.officeId) {
    conditions.push(eq(employees.officeId, filters.officeId));
  }
  if (filters.joinedFrom) {
    conditions.push(gte(employees.joiningDate, filters.joinedFrom));
  }
  if (filters.joinedTo) {
    conditions.push(lte(employees.joiningDate, filters.joinedTo));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalRow] = await db
    .select({ total: count() })
    .from(employees)
    .where(where);

  const rows = await db
    .select({
      id: employees.id,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      workEmail: employees.workEmail,
      employmentStatus: employees.employmentStatus,
      employmentType: employees.employmentType,
      workLocation: employees.workLocation,
      joiningDate: employees.joiningDate,
      departmentName: departments.name,
      designationName: designations.name,
    })
    .from(employees)
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .leftJoin(designations, eq(employees.designationId, designations.id))
    .where(where)
    .orderBy(asc(employees.employeeCode))
    .limit(EMPLOYEE_PAGE_SIZE)
    .offset((page - 1) * EMPLOYEE_PAGE_SIZE);

  return {
    rows,
    total: totalRow?.total ?? 0,
    page,
    pageSize: EMPLOYEE_PAGE_SIZE,
  };
}

export async function listEmployeesForExport(
  filters: Omit<EmployeeListFilters, "page">,
) {
  const result = await listEmployees({ ...filters, page: 1 });
  if (result.total <= EMPLOYEE_PAGE_SIZE) {
    return result.rows;
  }

  const pages = Math.ceil(result.total / EMPLOYEE_PAGE_SIZE);
  const rows = [...result.rows];
  for (let page = 2; page <= pages; page += 1) {
    const next = await listEmployees({ ...filters, page });
    rows.push(...next.rows);
  }
  return rows;
}

export async function findPossibleDuplicateEmployees(input: {
  firstName: string;
  lastName: string;
  workEmail: string;
  phone: string | null;
}) {
  const conditions = [
    eq(employees.workEmail, input.workEmail),
    and(
      ilike(employees.firstName, input.firstName),
      ilike(employees.lastName, input.lastName),
    )!,
  ];
  if (input.phone) {
    conditions.push(eq(employees.phone, input.phone));
  }

  return db
    .select({
      id: employees.id,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      workEmail: employees.workEmail,
    })
    .from(employees)
    .where(or(...conditions))
    .limit(5);
}

export async function getEmployeeDetail(id: string) {
  const employee = await getEmployeeRecord(id);
  if (!employee) {
    return null;
  }

  const [department] = employee.departmentId
    ? await db
        .select()
        .from(departments)
        .where(eq(departments.id, employee.departmentId))
        .limit(1)
    : [null];
  const [designation] = employee.designationId
    ? await db
        .select()
        .from(designations)
        .where(eq(designations.id, employee.designationId))
        .limit(1)
    : [null];
  const manager = employee.managerId
    ? await getEmployeeRecord(employee.managerId)
    : null;
  const [account] = await db
    .select({
      id: user.id,
      email: user.email,
      status: user.status,
      name: user.name,
    })
    .from(user)
    .where(eq(user.id, employee.userId))
    .limit(1);
  const roles = await db
    .select({
      key: roleDefinitions.key,
      name: roleDefinitions.name,
    })
    .from(userRoles)
    .innerJoin(roleDefinitions, eq(userRoles.roleId, roleDefinitions.id))
    .where(eq(userRoles.userId, employee.userId));
  const reports = await db
    .select({
      id: employees.id,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(employees)
    .where(eq(employees.managerId, employee.id))
    .orderBy(asc(employees.firstName));

  return {
    employee,
    department: department ?? null,
    designation: designation ?? null,
    manager,
    account: account ?? null,
    roles,
    reports,
  };
}

export async function listOrgChartEmployees(visibleIds?: Set<string> | null) {
  const conditions: SQL[] = [];
  if (visibleIds) {
    if (visibleIds.size === 0) {
      return [];
    }
    conditions.push(inArray(employees.id, [...visibleIds]));
  }

  return db
    .select({
      id: employees.id,
      managerId: employees.managerId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      employmentStatus: employees.employmentStatus,
      departmentId: employees.departmentId,
      departmentName: departments.name,
      designationName: designations.name,
    })
    .from(employees)
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .leftJoin(designations, eq(employees.designationId, designations.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(employees.firstName), asc(employees.lastName));
}

export async function listAuditLogsForEntity(entityType: string, entityId: string) {
  const { auditLogs } = await import("@/db/schema");
  return db
    .select()
    .from(auditLogs)
    .where(
      and(eq(auditLogs.entityType, entityType), eq(auditLogs.entityId, entityId)),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(50);
}
