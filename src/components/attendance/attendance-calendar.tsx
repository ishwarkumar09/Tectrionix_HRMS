import Link from "next/link";
import { attendanceStatusLabel } from "@/lib/attendance-constants";
import { listMonthGrid, shiftMonth } from "@/lib/attendance-dates";
import { formatMonth } from "@/lib/format";

type CalendarDay = {
  workDate: string;
  status: string;
};

export function AttendanceCalendar({
  month,
  weekStartsOn,
  days,
  selectedDate,
  basePath,
  extraParams = {},
}: {
  month: string;
  weekStartsOn: number;
  days: CalendarDay[];
  selectedDate?: string;
  basePath: string;
  extraParams?: Record<string, string | undefined>;
}) {
  const byDate = new Map(days.map((day) => [day.workDate, day.status]));
  const { cells } = listMonthGrid(month, weekStartsOn);
  const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const labels = [
    ...weekdayLabels.slice(weekStartsOn),
    ...weekdayLabels.slice(0, weekStartsOn),
  ];

  function href(next: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...extraParams, ...next })) {
      if (value) {
        params.set(key, value);
      }
    }
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  }

  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link
          href={href({ month: shiftMonth(month, -1), date: undefined })}
          className="text-sm underline"
        >
          Previous
        </Link>
        <h2 className="text-sm font-medium text-muted">{formatMonth(month)}</h2>
        <Link
          href={href({ month: shiftMonth(month, 1), date: undefined })}
          className="text-sm underline"
        >
          Next
        </Link>
      </div>
      <div className="grid grid-cols-7 gap-2 text-center text-xs text-muted">
        {labels.map((label) => (
          <div key={label}>{label}</div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-2">
        {cells.map((date, index) =>
          date ? (
            <Link
              key={date}
              href={href({ month, date })}
              className={`rounded-lg border px-2 py-3 text-left text-xs ${
                selectedDate === date
                  ? "border-foreground bg-background"
                  : "border-border"
              }`}
            >
              <div className="font-medium text-foreground">{date.slice(8)}</div>
              <div className="mt-1 text-muted-foreground">
                {byDate.get(date)
                  ? attendanceStatusLabel(byDate.get(date) ?? "")
                  : "—"}
              </div>
            </Link>
          ) : (
            <div key={`empty-${index}`} />
          ),
        )}
      </div>
    </article>
  );
}
