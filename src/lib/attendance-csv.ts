export function csvEscape(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function toAttendanceCsv(
  rows: Array<{
    employeeCode: string;
    firstName: string;
    lastName: string;
    departmentName: string | null;
    workDate: string;
    status: string;
    firstCheckInAt: Date | null;
    lastCheckOutAt: Date | null;
    totalWorkedMinutes: number;
    totalBreakMinutes: number;
    lateByMinutes: number;
    earlyLeaveByMinutes: number;
  }>,
) {
  const header = [
    "employeeCode",
    "name",
    "department",
    "workDate",
    "status",
    "checkInAt",
    "checkOutAt",
    "workedMinutes",
    "breakMinutes",
    "lateMinutes",
    "earlyLeaveMinutes",
  ];

  const lines = [
    header.join(","),
    ...rows.map((row) =>
      [
        csvEscape(row.employeeCode),
        csvEscape(`${row.firstName} ${row.lastName}`.trim()),
        csvEscape(row.departmentName),
        csvEscape(row.workDate),
        csvEscape(row.status),
        csvEscape(row.firstCheckInAt?.toISOString() ?? ""),
        csvEscape(row.lastCheckOutAt?.toISOString() ?? ""),
        csvEscape(row.totalWorkedMinutes),
        csvEscape(row.totalBreakMinutes),
        csvEscape(row.lateByMinutes),
        csvEscape(row.earlyLeaveByMinutes),
      ].join(","),
    ),
  ];

  return `${lines.join("\n")}\n`;
}
