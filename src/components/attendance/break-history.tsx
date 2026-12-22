import { BREAK_TYPE_LABELS } from "@/lib/attendance-break-policy";
import { sessionMinutes } from "@/lib/attendance-calculations";
import { formatDurationMinutes } from "@/lib/format";
import { formatInOrganizationTimezone } from "@/lib/organization-format";
import type { AttendanceBreakType } from "@/db/schema/attendance";

type BreakRow = {
  id: string;
  breakType: string;
  startAt: Date;
  endAt: Date | null;
};

export function BreakHistory({
  rows,
  timezone,
}: {
  rows: BreakRow[];
  timezone: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No breaks recorded for this day.</p>
    );
  }

  return (
    <ul className="space-y-2 text-sm">
      {rows.map((row) => (
        <li key={row.id} className="flex justify-between gap-4">
          <span>
            {BREAK_TYPE_LABELS[row.breakType as AttendanceBreakType] ?? row.breakType}
            {": "}
            {formatInOrganizationTimezone(row.startAt, timezone, {
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            })}
            {" – "}
            {row.endAt
              ? formatInOrganizationTimezone(row.endAt, timezone, {
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                })
              : "Open"}
          </span>
          <span className="font-medium">
            {formatDurationMinutes(sessionMinutes(row.startAt, row.endAt))}
          </span>
        </li>
      ))}
    </ul>
  );
}
