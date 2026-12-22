import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { departments, employees } from "@/db/schema";

export async function listDepartments() {
  return db
    .select({
      id: departments.id,
      name: departments.name,
      description: departments.description,
      headEmployeeId: departments.headEmployeeId,
      parentDepartmentId: departments.parentDepartmentId,
      isActive: departments.isActive,
      headFirstName: employees.firstName,
      headLastName: employees.lastName,
    })
    .from(departments)
    .leftJoin(employees, eq(departments.headEmployeeId, employees.id))
    .orderBy(asc(departments.name));
}

export async function getDepartmentById(id: string) {
  const [row] = await db
    .select()
    .from(departments)
    .where(eq(departments.id, id))
    .limit(1);
  return row ?? null;
}

export async function countEmployeesInDepartment(departmentId: string) {
  const [row] = await db
    .select({ total: count() })
    .from(employees)
    .where(eq(employees.departmentId, departmentId));
  return row?.total ?? 0;
}

export async function listActiveDepartments() {
  return db
    .select({
      id: departments.id,
      name: departments.name,
    })
    .from(departments)
    .where(eq(departments.isActive, true))
    .orderBy(asc(departments.name));
}
