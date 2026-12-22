import { BreakHistory } from "@/components/attendance/break-history";
import { attendanceStatusLabel } from "@/lib/attendance-constants";
import { formatDate, formatDurationMinutes } from "@/lib/format";
import { formatInOrganizationTimezone } from "@/lib/organization-format";
import { checkInSourceLabel } from "@/lib/status-labels";

type SessionRow = {
  id: string;
  checkInAt: Date;
  checkOutAt: Date | null;
  checkInSource: string;
};

type BreakRow = {
  id: string;
  breakType: string;
  startAt: Date;
  endAt: Date | null;
};

export function AttendanceDayDetail({
  workDate,
  timezone,
  status,
  workedMinutes,
  sessions,
  breaks,
  dateFormat,
}: {
  workDate: string;
  timezone: string;
  status?: string | null;
  workedMinutes?: number;
  sessions: SessionRow[];
  breaks: BreakRow[];
  dateFormat?: string;
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Day detail · {formatDate(workDate, dateFormat)}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {status ? attendanceStatusLabel(status) : "No attendance record"}
        {typeof workedMinutes === "number"
          ? ` · Worked ${formatDurationMinutes(workedMinutes)}`
          : ""}
      </p>
      <h3 className="mt-4 text-sm font-medium">Sessions</h3>
      {sessions.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No sessions.</p>
      ) : (
        <ul className="mt-2 space-y-2 text-sm">
          {sessions.map((session) => (
            <li key={session.id} className="flex justify-between gap-4">
              <span>
                {formatInOrganizationTimezone(session.checkInAt, timezone, {
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                })}
                {" – "}
                {session.checkOutAt
                  ? formatInOrganizationTimezone(session.checkOutAt, timezone, {
                      hour: "2-digit",
                      minute: "2-digit",
                      hourCycle: "h23",
                    })
                  : "Open"}
              </span>
              <span className="font-medium">{checkInSourceLabel(session.checkInSource)}</span>
            </li>
          ))}
        </ul>
      )}
      <h3 className="mt-4 text-sm font-medium">Breaks</h3>
      <div className="mt-2">
        <BreakHistory rows={breaks} timezone={timezone} />
      </div>
    </article>
  );
}
