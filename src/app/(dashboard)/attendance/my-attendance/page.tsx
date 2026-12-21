import { Suspense } from "react";
import { AttendanceCalendar } from "@/components/attendance/attendance-calendar";
import { AttendanceDayDetail } from "@/components/attendance/attendance-day-detail";
import { AttendanceHistory } from "@/components/attendance/attendance-history";
import { AttendanceWidget } from "@/components/attendance/attendance-widget";
import { BreakHistory } from "@/components/attendance/break-history";
import { CorrectionRequestForm } from "@/components/attendance/correction-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  getAttendanceDayDetail,
  getTodayAttendanceSnapshot,
  listAttendanceHistory,
  listAttendanceRecordsForRange,
} from "@/db/queries/attendance";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { calendarDaysForMonth } from "@/lib/attendance-calendar";
import { monthDateRange } from "@/lib/attendance-dates";
import { getOrganizationWeekStartsOn } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function MyAttendanceContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const access = await requirePageAccess(["attendance.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view your attendance."
        />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My Attendance" />
        <EmptyState
          title="No employee profile yet"
          description="Ask HR to link an employee record before recording attendance."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const [snapshot, history, weekStartsOn] = await Promise.all([
    getTodayAttendanceSnapshot(employee.id),
    listAttendanceHistory(employee.id),
    getOrganizationWeekStartsOn(),
  ]);
  const month = firstValue(raw.month) ?? snapshot?.workDate.slice(0, 7) ?? "2026-12";
  const selectedDate = firstValue(raw.date);
  const range = monthDateRange(month);
  const monthRecords = await listAttendanceRecordsForRange(
    employee.id,
    range.start,
    range.end,
  );
  const dayDetail = selectedDate
    ? await getAttendanceDayDetail(employee.id, selectedDate)
    : snapshot
      ? {
          record: snapshot.record,
          sessions: snapshot.sessions,
          breaks: snapshot.breaks,
        }
      : null;

  return (
    <section className="space-y-6">
      <PageHeader
        title="My Attendance"
        description="Check in, take breaks, check out, and review attendance recorded from server time."
      />
      <AttendanceWidget user={access.user} />
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Today&apos;s breaks</h2>
        <div className="mt-3">
          <BreakHistory
            rows={snapshot?.breaks ?? []}
            timezone={snapshot?.policy.timezone ?? "Asia/Kolkata"}
          />
        </div>
      </article>
      <AttendanceCalendar
        month={month}
        weekStartsOn={weekStartsOn}
        days={calendarDaysForMonth({
          month,
          lastDay: range.lastDay,
          timezone: snapshot?.policy.timezone ?? "Asia/Kolkata",
          weekOffDays: snapshot?.policy.weekOffDays,
          records: monthRecords,
        })}
        selectedDate={selectedDate}
        basePath="/attendance/my-attendance"
      />
      {dayDetail ? (
        <AttendanceDayDetail
          workDate={selectedDate ?? snapshot?.workDate ?? month}
          timezone={snapshot?.policy.timezone ?? "Asia/Kolkata"}
          status={dayDetail.record?.status}
          workedMinutes={dayDetail.record?.totalWorkedMinutes}
          sessions={dayDetail.sessions}
          breaks={dayDetail.breaks}
        />
      ) : null}
      <CorrectionRequestForm defaultDate={snapshot?.workDate ?? month + "-01"} />
      <AttendanceHistory
        rows={history}
        timezone={snapshot?.policy.timezone ?? "Asia/Kolkata"}
      />
    </section>
  );
}

export default function MyAttendancePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading attendance...</p>}>
      <MyAttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}
