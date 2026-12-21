import { getLocalWeekday } from "@/lib/attendance-dates";
import { normalizeWeekOffDays } from "@/lib/attendance-break-policy";

export function calendarDaysForMonth(input: {
  month: string;
  lastDay: number;
  timezone: string;
  weekOffDays: unknown;
  records: Array<{ workDate: string; status: string }>;
}) {
  const weekOffDays = normalizeWeekOffDays(input.weekOffDays);
  const byDate = new Map(input.records.map((record) => [record.workDate, record.status]));
  const days: Array<{ workDate: string; status: string }> = [];

  for (let day = 1; day <= input.lastDay; day += 1) {
    const workDate = `${input.month}-${String(day).padStart(2, "0")}`;
    const recorded = byDate.get(workDate);
    if (recorded) {
      days.push({ workDate, status: recorded });
      continue;
    }
    if (weekOffDays.includes(getLocalWeekday(workDate, input.timezone))) {
      days.push({ workDate, status: "WEEK_OFF" });
    }
  }

  return days;
}
