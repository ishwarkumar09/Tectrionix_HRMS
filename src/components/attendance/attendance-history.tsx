import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { attendanceStatusLabel } from "@/lib/attendance-constants";
import { formatDate, formatDurationMinutes } from "@/lib/format";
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
  dateFormat,
}: {
  rows: HistoryRow[];
  timezone: string;
  dateFormat?: string;
}) {
  return (
    <DataTable
      tableId="attendance-history"
      rows={rows}
      getRowKey={(row) => row.id}
      emptyTitle="No attendance history yet"
      emptyDescription="Check in to create the first attendance record for this employee."
      searchPlaceholder="Search attendance"
      columns={[
        {
          key: "date",
          header: "Work date",
          render: (row) => formatDate(row.workDate, dateFormat),
          searchValue: (row) => row.workDate,
          sortValue: (row) => row.workDate,
        },
        {
          key: "status",
          header: "Status",
          render: (row) => <Badge>{attendanceStatusLabel(row.status)}</Badge>,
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
              : "Not available",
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
              : "Not available",
        },
        {
          key: "worked",
          header: "Worked",
          render: (row) => formatDurationMinutes(row.totalWorkedMinutes),
        },
        {
          key: "late",
          header: "Late",
          render: (row) =>
            row.lateByMinutes > 0 ? formatDurationMinutes(row.lateByMinutes) : "On time",
        },
      ]}
    />
  );
}
