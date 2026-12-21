export type PolicyAssignmentRange = {
  id?: string;
  effectiveFrom: string;
  effectiveTo: string | null;
};

function rangeEnd(value: string | null) {
  return value ?? "9999-12-31";
}

export function assignmentRangesOverlap(
  left: PolicyAssignmentRange,
  right: PolicyAssignmentRange,
) {
  return (
    left.effectiveFrom <= rangeEnd(right.effectiveTo) &&
    right.effectiveFrom <= rangeEnd(left.effectiveTo)
  );
}

export function findOverlappingAssignment(
  candidate: PolicyAssignmentRange,
  existing: readonly PolicyAssignmentRange[],
) {
  return (
    existing.find(
      (item) =>
        item.id !== candidate.id && assignmentRangesOverlap(candidate, item),
    ) ?? null
  );
}

export function previousDate(workDate: string) {
  const date = new Date(`${workDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
