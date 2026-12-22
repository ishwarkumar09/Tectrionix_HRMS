import { getEmployeeRecord } from "@/db/queries/employees";
import {
  getRosterDay,
  getShiftById,
  listCoveringShiftAssignments,
} from "@/db/queries/workforce";
import { pickShiftAssignment } from "@/lib/shift-resolution";

export async function resolveEmployeeShift(employeeId: string, workDate: string) {
  const roster = await getRosterDay(employeeId, workDate);
  if (roster) {
    return getShiftById(roster.shiftId);
  }

  const employee = await getEmployeeRecord(employeeId);
  if (!employee) {
    return null;
  }
  const assignments = await listCoveringShiftAssignments(workDate);
  const match = pickShiftAssignment(
    assignments,
    employee.id,
    employee.departmentId,
    workDate,
  );
  if (!match) {
    return null;
  }
  return getShiftById(match.shiftId);
}

export function applyShiftToPolicy<T extends {
  workStartTime: string;
  workEndTime: string;
  weekOffDays: unknown;
  crossesMidnight?: boolean;
}>(policy: T, shift: {
  startTime: string;
  endTime: string;
  weekOffDays: number[];
  crossesMidnight: boolean;
} | null) {
  if (!shift) {
    return policy;
  }
  return {
    ...policy,
    workStartTime: shift.startTime,
    workEndTime: shift.endTime,
    weekOffDays: shift.weekOffDays,
    crossesMidnight: shift.crossesMidnight,
  };
}
