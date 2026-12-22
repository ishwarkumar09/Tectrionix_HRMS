"use client";

import { AttendanceActions } from "@/components/attendance/attendance-actions";
import type { AttendanceUiState } from "@/lib/attendance-state";
import { attendanceStateLabel } from "@/lib/status-labels";

export function HeaderAttendance({ state }: { state: AttendanceUiState }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <span className="hidden text-xs text-muted-foreground md:inline">
        {attendanceStateLabel(state)}
      </span>
      <AttendanceActions state={state} compact />
    </div>
  );
}
