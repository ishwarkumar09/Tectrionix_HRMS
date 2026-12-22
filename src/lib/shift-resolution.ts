export type ShiftWindow = {
  id: string;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  weekOffDays: number[];
  overtimeEligible: boolean;
};

export function assignmentCoversDate(
  assignment: { effectiveFrom: string; effectiveTo: string | null },
  workDate: string,
) {
  if (assignment.effectiveFrom > workDate) {
    return false;
  }
  return !assignment.effectiveTo || assignment.effectiveTo >= workDate;
}

export function pickShiftAssignment<T extends {
  employeeId: string | null;
  departmentId: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
}>(
  assignments: readonly T[],
  employeeId: string,
  departmentId: string | null,
  workDate: string,
) {
  const covering = assignments.filter((assignment) =>
    assignmentCoversDate(assignment, workDate),
  );
  const employeeMatch = covering
    .filter((assignment) => assignment.employeeId === employeeId)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  if (employeeMatch) {
    return employeeMatch;
  }
  if (!departmentId) {
    return null;
  }
  return (
    covering
      .filter((assignment) => assignment.departmentId === departmentId)
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null
  );
}

export function shiftsOverlap(
  first: { startTime: string; endTime: string; crossesMidnight: boolean },
  second: { startTime: string; endTime: string; crossesMidnight: boolean },
) {
  const toRange = (shift: typeof first) => {
    const start = minutes(shift.startTime);
    let end = minutes(shift.endTime);
    if (shift.crossesMidnight || end <= start) {
      end += 24 * 60;
    }
    return { start, end };
  };
  const a = toRange(first);
  const b = toRange(second);
  const overlaps = (
    left: { start: number; end: number },
    right: { start: number; end: number },
  ) => left.start < right.end && right.start < left.end;
  return (
    overlaps(a, b) ||
    overlaps(a, { start: b.start + 24 * 60, end: b.end + 24 * 60 }) ||
    overlaps({ start: a.start + 24 * 60, end: a.end + 24 * 60 }, b)
  );
}

function minutes(value: string) {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

export function weekPeriod(workDate: string, weekStartsOn: number) {
  const date = new Date(`${workDate}T00:00:00.000Z`);
  const weekday = date.getUTCDay();
  const delta = (weekday - weekStartsOn + 7) % 7;
  date.setUTCDate(date.getUTCDate() - delta);
  const start = date.toISOString().slice(0, 10);
  date.setUTCDate(date.getUTCDate() + 6);
  return { start, end: date.toISOString().slice(0, 10) };
}

export function monthPeriod(workDate: string) {
  const start = `${workDate.slice(0, 7)}-01`;
  const date = new Date(`${start}T00:00:00.000Z`);
  date.setUTCMonth(date.getUTCMonth() + 1);
  date.setUTCDate(0);
  return { start, end: date.toISOString().slice(0, 10) };
}
