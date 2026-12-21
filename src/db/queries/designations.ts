import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { departments, designations, employees } from "@/db/schema";

export async function listDesignations() {
  return db
    .select({
      id: designations.id,
      name: designations.name,
      description: designations.description,
      departmentId: designations.departmentId,
      departmentName: departments.name,
      isActive: designations.isActive,
    })
    .from(designations)
    .leftJoin(departments, eq(designations.departmentId, departments.id))
    .orderBy(asc(designations.name));
}

export async function getDesignationById(id: string) {
  const [row] = await db
    .select()
    .from(designations)
    .where(eq(designations.id, id))
    .limit(1);
  return row ?? null;
}

export async function countEmployeesWithDesignation(designationId: string) {
  const [row] = await db
    .select({ total: count() })
    .from(employees)
    .where(eq(employees.designationId, designationId));
  return row?.total ?? 0;
}

export async function listActiveDesignations() {
  return db
    .select({
      id: designations.id,
      name: designations.name,
      departmentId: designations.departmentId,
    })
    .from(designations)
    .where(eq(designations.isActive, true))
    .orderBy(asc(designations.name));
}
