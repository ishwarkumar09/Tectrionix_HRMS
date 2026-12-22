import type { LifecycleEventType } from "@/lib/hrms-constants";
import { employmentTypeLabel, workLocationLabel } from "@/lib/status-labels";

export type LifecycleChange = {
  eventType: LifecycleEventType;
  fromValue?: string | null;
  toValue?: string | null;
  notes?: string | null;
};

export function detectLifecycleChanges(input: {
  previous: {
    departmentId: string | null;
    designationId: string | null;
    managerId: string | null;
    workLocation: string;
    officeId: string | null;
    employmentStatus: string;
    employmentType: string;
    jobGradeId: string | null;
  };
  next: {
    departmentId: string | null;
    designationId: string | null;
    managerId: string | null;
    workLocation: string;
    officeId: string | null;
    employmentStatus: string;
    employmentType: string;
    jobGradeId: string | null;
  };
  labels: {
    department?: (id: string | null) => string | null;
    designation?: (id: string | null) => string | null;
    manager?: (id: string | null) => string | null;
    office?: (id: string | null) => string | null;
    grade?: (id: string | null) => string | null;
  };
}): LifecycleChange[] {
  const changes: LifecycleChange[] = [];
  const label = (
    getter: ((id: string | null) => string | null) | undefined,
    id: string | null,
  ) => getter?.(id) ?? id;

  if (input.previous.departmentId !== input.next.departmentId) {
    changes.push({
      eventType: "DEPARTMENT_TRANSFER",
      fromValue: label(input.labels.department, input.previous.departmentId),
      toValue: label(input.labels.department, input.next.departmentId),
    });
  }

  if (input.previous.designationId !== input.next.designationId) {
    changes.push({
      eventType:
        input.previous.jobGradeId !== input.next.jobGradeId
          ? "PROMOTION"
          : "DESIGNATION_CHANGE",
      fromValue: label(input.labels.designation, input.previous.designationId),
      toValue: label(input.labels.designation, input.next.designationId),
    });
  } else if (input.previous.jobGradeId !== input.next.jobGradeId) {
    changes.push({
      eventType: "PROMOTION",
      fromValue: label(input.labels.grade, input.previous.jobGradeId),
      toValue: label(input.labels.grade, input.next.jobGradeId),
    });
  }

  if (input.previous.managerId !== input.next.managerId) {
    changes.push({
      eventType: "MANAGER_CHANGE",
      fromValue: label(input.labels.manager, input.previous.managerId),
      toValue: label(input.labels.manager, input.next.managerId),
    });
  }

  if (
    input.previous.workLocation !== input.next.workLocation ||
    input.previous.officeId !== input.next.officeId
  ) {
    changes.push({
      eventType: "LOCATION_CHANGE",
      fromValue: [
        workLocationLabel(input.previous.workLocation),
        label(input.labels.office, input.previous.officeId),
      ]
        .filter(Boolean)
        .join(" · "),
      toValue: [
        workLocationLabel(input.next.workLocation),
        label(input.labels.office, input.next.officeId),
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }

  if (input.previous.employmentType !== input.next.employmentType) {
    changes.push({
      eventType: "EMPLOYMENT_TYPE_CHANGE",
      fromValue: employmentTypeLabel(input.previous.employmentType),
      toValue: employmentTypeLabel(input.next.employmentType),
    });
  }

  if (input.previous.employmentStatus !== input.next.employmentStatus) {
    const next = input.next.employmentStatus;
    const previous = input.previous.employmentStatus;
    let eventType: LifecycleEventType = "STATUS_CHANGE";
    if (next === "RESIGNED") eventType = "RESIGNATION";
    if (next === "TERMINATED") eventType = "TERMINATION";
    if (
      next === "ACTIVE" &&
      (previous === "INACTIVE" ||
        previous === "RESIGNED" ||
        previous === "TERMINATED")
    ) {
      eventType = "REJOINING";
    }
    changes.push({
      eventType,
      fromValue: previous,
      toValue: next,
    });
  }

  return changes;
}
