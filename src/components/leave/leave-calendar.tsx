import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";
import { eachDateInclusive, isWeekend } from "@/lib/capacity";
import { formatDate } from "@/lib/format";
import { endOfMonth, startOfMonth, shiftPlanAnchor } from "@/lib/plan";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

type CalendarLeave = {
  id: string;
  firstName: string;
  lastName: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
};

type CalendarHoliday = {
  id: string;
  name: string;
  holidayDate: string;
};

function weekdayLabels() {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
}

export function LeaveCalendar({
  month,
  today,
  dateFormat,
  leaves,
  holidays,
}: {
  month: string;
  today: string;
  dateFormat: string;
  leaves: CalendarLeave[];
  holidays: CalendarHoliday[];
}) {
  const start = startOfMonth(month);
  const end = endOfMonth(month);
  const dates = eachDateInclusive(start, end);
  const leading = new Date(`${start}T00:00:00.000Z`).getUTCDay();
  const holidayByDate = new Map(holidays.map((holiday) => [holiday.holidayDate, holiday]));
  const previous = shiftPlanAnchor(start, "month", -1).slice(0, 7);
  const next = shiftPlanAnchor(start, "month", 1).slice(0, 7);
  const monthLabel = `${MONTHS[Number(start.slice(5, 7)) - 1]} ${start.slice(0, 4)}`;

  return (
    <article className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-muted">Leave calendar</h2>
        <div className="flex flex-wrap gap-2">
          <Link href={`/leave?month=${previous}`} className={buttonClassName({ variant: "secondary", size: "sm" })}>
            Previous
          </Link>
          <Link
            href={`/leave?month=${today.slice(0, 7)}`}
            className={buttonClassName({ variant: "secondary", size: "sm" })}
          >
            This month
          </Link>
          <Link href={`/leave?month=${next}`} className={buttonClassName({ variant: "secondary", size: "sm" })}>
            Next
          </Link>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">{monthLabel}</p>
      <div className="grid grid-cols-7 gap-1">
        {weekdayLabels().map((label) => (
          <p key={label} className="px-1 text-xs font-medium text-muted">
            {label}
          </p>
        ))}
        {Array.from({ length: leading }).map((_, index) => (
          <div key={`pad-${index}`} className="min-h-24 rounded-xl border border-transparent" />
        ))}
        {dates.map((date) => {
          const holiday = holidayByDate.get(date);
          const dayLeaves = leaves.filter(
            (leave) => leave.startDate <= date && leave.endDate >= date,
          );
          return (
            <section
              key={date}
              className={`min-h-24 rounded-xl border border-border p-2 ${
                isWeekend(date) ? "bg-background opacity-70" : "bg-hover/40"
              }`}
            >
              <p className="text-xs font-medium">{formatDate(date, dateFormat)}</p>
              {holiday ? (
                <p className="mt-1 text-[11px] text-muted-foreground">{holiday.name}</p>
              ) : null}
              <ul className="mt-1 space-y-1">
                {dayLeaves.slice(0, 3).map((leave) => (
                  <li key={leave.id} className="truncate text-[11px]" title={`${leave.firstName} ${leave.lastName}`}>
                    {leave.firstName} {leave.lastName}
                    {leave.isHalfDay ? " · ½" : ""}
                  </li>
                ))}
                {dayLeaves.length > 3 ? (
                  <li className="text-[11px] text-muted-foreground">+{dayLeaves.length - 3} more</li>
                ) : null}
              </ul>
            </section>
          );
        })}
      </div>
    </article>
  );
}
