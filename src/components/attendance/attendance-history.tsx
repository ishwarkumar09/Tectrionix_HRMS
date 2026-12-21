import { DataTable } from "@/components/ui/data-table";
import { attendanceStatusLabel } from "@/lib/attendance-constants";
import { formatMinutes } from "@/lib/attendance-dates";
import { formatInOrganizationTimezone } from "@/lib/organization-format";

type HistoryRow = {
  id: string;
  workDate: string;
  status: string;
  firstCheckInAt: Date | null;
  lastCheckOutAt: Date | null;
  totalWorkedMinutes: number;
  lateByMinutes: number;
};

export function AttendanceHistory({
  rows,
  timezone,
}: {
  rows: HistoryRow[];
  timezone: string;
}) {
  return (
    <DataTable
      rows={rows}
      getRowKey={(row) => row.id}
      emptyTitle="No attendance history yet"
      emptyDescription="Check in to create the first attendance record for this employee."
      columns={[
        { key: "date", header: "Work date", render: (row) => row.workDate },
        {
          key: "status",
          header: "Status",
          render: (row) => attendanceStatusLabel(row.status),
        },
        {
          key: "in",
          header: "Check-in",
          render: (row) =>
            row.firstCheckInAt
              ? formatInOrganizationTimezone(row.firstCheckInAt, timezone, {
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                })
              : "—",
        },
        {
          key: "out",
          header: "Check-out",
          render: (row) =>
            row.lastCheckOutAt
              ? formatInOrganizationTimezone(row.lastCheckOutAt, timezone, {
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                })
              : "—",
        },
        {
          key: "worked",
          header: "Worked",
          render: (row) => formatMinutes(row.totalWorkedMinutes),
        },
        {
          key: "late",
          header: "Late",
          render: (row) =>
            row.lateByMinutes > 0 ? `${row.lateByMinutes} min` : "—",
        },
      ]}
    />
  );
}
