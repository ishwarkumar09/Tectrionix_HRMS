import { csvEscape } from "@/lib/attendance-csv";

export function toTimeTrackingCsv(
  rows: Array<{
    employeeCode: string;
    employeeName: string;
    projectName: string;
    issueKey: string;
    issueTitle: string;
    startedAt: Date;
    endedAt: Date | null;
    durationMinutes: number | null;
    source: string;
    status: string;
    description: string | null;
  }>,
) {
  const header = [
    "employeeCode",
    "name",
    "project",
    "issueKey",
    "issueTitle",
    "startedAt",
    "endedAt",
    "durationMinutes",
    "source",
    "status",
    "description",
  ];
  const lines = [
    header.join(","),
    ...rows.map((row) =>
      [
        csvEscape(row.employeeCode),
        csvEscape(row.employeeName),
        csvEscape(row.projectName),
        csvEscape(row.issueKey),
        csvEscape(row.issueTitle),
        csvEscape(row.startedAt.toISOString()),
        csvEscape(row.endedAt?.toISOString() ?? ""),
        csvEscape(row.durationMinutes),
        csvEscape(row.source),
        csvEscape(row.status),
        csvEscape(row.description),
      ].join(","),
    ),
  ];
  return `${lines.join("\n")}\n`;
}
