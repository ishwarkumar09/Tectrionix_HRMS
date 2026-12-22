import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CorrectionRequestForm } from "@/components/attendance/correction-form";
import { CorrectionReviewActions } from "@/components/attendance/correction-review-actions";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { listCorrectionRequests } from "@/db/queries/attendance";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { CORRECTION_STATUSES, correctionStatusLabel } from "@/lib/attendance-constants";
import {
  canCancelAttendanceCorrection,
  canReviewAttendanceCorrection,
} from "@/lib/attendance-corrections";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatDate } from "@/lib/format";
import { formatInOrganizationTimezone } from "@/lib/organization-format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function CorrectionsContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess([
    "attendance.correct",
    "attendance.manage",
    "attendance.read_self",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view correction requests."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const status = firstValue(raw.status) ?? "";
  const from = firstValue(raw.from) ?? "";
  const to = firstValue(raw.to) ?? "";
  const validStatus = CORRECTION_STATUSES.includes(status as (typeof CORRECTION_STATUSES)[number])
    ? status
    : "";

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleAttendanceEmployeeIds(
    access.user,
    viewer?.id ?? null,
    links,
  );
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const today = getLocalWorkDate(new Date(), timezone);
  const requests = await listCorrectionRequests({
    visibleIds:
      hasPermission(access.user, "attendance.manage") ||
      hasPermission(access.user, "attendance.read_all")
        ? null
        : visibleIds,
    includeOwnEmployeeId: viewer?.id ?? null,
    status: validStatus || undefined,
  });
  const filtered = requests.filter((request) => {
    if (from && request.workDate < from) {
      return false;
    }
    if (to && request.workDate > to) {
      return false;
    }
    return true;
  });
  const hasFilters = Boolean(validStatus || from || to);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Correction Requests"
        description="Submit a correction for your own attendance, or review requests you are allowed to approve."
        actions={
          viewer && hasPermission(access.user, "attendance.read_self") ? (
            <CorrectionRequestForm defaultDate={today} />
          ) : null
        }
      />
      <form>
        <FilterBar>
          <select
            name="status"
            defaultValue={validStatus}
            aria-label="Status"
            className={filterControlClassName}
          >
            <option value="">All statuses</option>
            {CORRECTION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {correctionStatusLabel(value)}
              </option>
            ))}
          </select>
          <input
            type="date"
            name="from"
            defaultValue={from}
            aria-label="From date"
            className={filterControlClassName}
          />
          <input
            type="date"
            name="to"
            defaultValue={to}
            aria-label="To date"
            className={filterControlClassName}
          />
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      <DataTable
        tableId="attendance-corrections"
        rows={filtered}
        getRowKey={(row) => row.id}
        emptyTitle={hasFilters ? "No matching correction requests" : "No correction requests yet"}
        emptyDescription={
          hasFilters
            ? "Try a different status or date range."
            : "Submitted requests will appear here for review."
        }
        searchPlaceholder="Search employee or reason"
        columns={[
          {
            key: "employee",
            header: "Employee",
            hideable: false,
            render: (row) => (
              <PersonCell name={employeeDisplayName(row)} secondary={row.employeeCode} />
            ),
            searchValue: (row) => `${employeeDisplayName(row)} ${row.employeeCode} ${row.reason}`,
            sortValue: (row) => employeeDisplayName(row),
          },
          {
            key: "date",
            header: "Work date",
            render: (row) => formatDate(row.workDate, dateFormat),
            sortValue: (row) => row.workDate,
          },
          {
            key: "requested",
            header: "Requested times",
            render: (row) =>
              `${
                row.requestedCheckInAt
                  ? `In ${formatInOrganizationTimezone(row.requestedCheckInAt, timezone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`
                  : "In unchanged"
              } · ${
                row.requestedCheckOutAt
                  ? `Out ${formatInOrganizationTimezone(row.requestedCheckOutAt, timezone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`
                  : "Out unchanged"
              }`,
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{correctionStatusLabel(row.status)}</Badge>,
            searchValue: (row) => correctionStatusLabel(row.status),
          },
          {
            key: "reason",
            header: "Reason",
            render: (row) => (
              <div>
                <p>{row.reason}</p>
                {row.attachmentFileName ? (
                  <a
                    className="text-sm underline"
                    href={`/api/workforce-attachments/correction/${row.id}`}
                  >
                    {row.attachmentFileName}
                  </a>
                ) : null}
                {row.reviewComment ? (
                  <p className="text-muted-foreground">Review: {row.reviewComment}</p>
                ) : null}
              </div>
            ),
            searchValue: (row) => row.reason,
          },
          {
            key: "actions",
            header: "Actions",
            sortable: false,
            render: (row) => (
              <CorrectionReviewActions
                requestId={row.id}
                canReview={
                  (row.status === "PENDING" || row.status === "PENDING_HR") &&
                  canReviewAttendanceCorrection(
                    access.user,
                    row.employeeId,
                    row.userId,
                    viewer?.id ?? null,
                    links,
                  ) &&
                  (row.status !== "PENDING_HR" ||
                    hasPermission(access.user, "attendance.manage"))
                }
                canCancel={canCancelAttendanceCorrection(
                  access.user,
                  row.userId,
                  row.status,
                )}
              />
            ),
          },
        ]}
      />
    </section>
  );
}

export default function AttendanceCorrectionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CorrectionsContent searchParams={searchParams} />
    </Suspense>
  );
}
