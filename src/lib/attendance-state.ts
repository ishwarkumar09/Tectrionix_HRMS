export type AttendanceUiState =
  | "NOT_CHECKED_IN"
  | "WORKING"
  | "ON_BREAK"
  | "CHECKED_OUT";

export function attendanceUiState(snapshot: {
  openBreak: unknown;
  openSession: unknown;
  record?: { lastCheckOutAt: Date | null } | null;
}): AttendanceUiState {
  if (snapshot.openBreak) {
    return "ON_BREAK";
  }
  if (snapshot.openSession) {
    return "WORKING";
  }
  if (snapshot.record?.lastCheckOutAt) {
    return "CHECKED_OUT";
  }
  return "NOT_CHECKED_IN";
}
