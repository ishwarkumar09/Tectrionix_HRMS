import { db } from "@/db";
import { listDepartments } from "@/db/queries/departments";
import { listDesignations } from "@/db/queries/designations";
import { listEmployeeOptions } from "@/db/queries/employees";
import { listJobGrades, listOffices } from "@/db/queries/org-structure";
import { employmentHistory } from "@/db/schema";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationTimezone } from "@/lib/organization";
import type { LifecycleChange } from "@/services/employees/lifecycle";

export {
  detectLifecycleChanges,
  type LifecycleChange,
} from "@/services/employees/lifecycle";

type HistoryWriter = {
  insert: typeof db.insert;
};

export async function writeEmploymentHistory(
  writer: HistoryWriter,
  input: {
    employeeId: string;
    actorId?: string | null;
    effectiveDate: string;
    changes: LifecycleChange[];
  },
) {
  if (input.changes.length === 0) {
    return;
  }

  await writer.insert(employmentHistory).values(
    input.changes.map((change) => ({
      employeeId: input.employeeId,
      eventType: change.eventType,
      effectiveDate: input.effectiveDate,
      fromValue: change.fromValue ?? null,
      toValue: change.toValue ?? null,
      notes: change.notes ?? null,
      actorId: input.actorId ?? null,
    })),
  );
}

export async function loadLifecycleLabels() {
  const [departmentRows, designationRows, employeeRows, officeRows, gradeRows] =
    await Promise.all([
      listDepartments(),
      listDesignations(),
      listEmployeeOptions(),
      listOffices(),
      listJobGrades(),
    ]);

  const departmentsById = new Map(departmentRows.map((row) => [row.id, row.name]));
  const designationsById = new Map(
    designationRows.map((row) => [row.id, row.name]),
  );
  const employeesById = new Map(
    employeeRows.map((row) => [row.id, employeeDisplayName(row)]),
  );
  const officesById = new Map(officeRows.map((row) => [row.id, row.name]));
  const gradesById = new Map(gradeRows.map((row) => [row.id, row.name]));

  return {
    department: (id: string | null) => (id ? (departmentsById.get(id) ?? id) : null),
    designation: (id: string | null) =>
      id ? (designationsById.get(id) ?? id) : null,
    manager: (id: string | null) => (id ? (employeesById.get(id) ?? id) : null),
    office: (id: string | null) => (id ? (officesById.get(id) ?? id) : null),
    grade: (id: string | null) => (id ? (gradesById.get(id) ?? id) : null),
  };
}

export async function organizationEffectiveDate() {
  const timezone = await getOrganizationTimezone();
  return getLocalWorkDate(new Date(), timezone);
}
