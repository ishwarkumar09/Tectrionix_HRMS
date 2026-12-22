import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listHolidays } from "@/db/queries/leave";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

async function HolidaysContent() {
  const access = await requirePageAccess([
    "leave.read_self",
    "leave.read_team",
    "leave.read_all",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view holidays."
        />
      </section>
    );
  }

  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const today = getLocalWorkDate(new Date(), timezone);
  const year = today.slice(0, 4);
  const employee = await getEmployeeByUserId(access.user.id);
  const holidays = (await listHolidays(`${year}-01-01`, `${year}-12-31`)).filter((holiday) => {
    if (holiday.scope === "DEPARTMENT") {
      return !employee?.departmentId || holiday.departmentId === employee.departmentId;
    }
    if (holiday.scope === "LOCATION") {
      return !employee?.officeId || holiday.officeId === employee.officeId;
    }
    return true;
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title="Holidays"
        description="Organization, department, and office holidays that affect leave duration and attendance calendars."
      />
      <DataTable
        tableId="employee-holidays"
        rows={holidays}
        getRowKey={(row) => row.id}
        emptyTitle="No holidays this year"
        emptyDescription="HR can add holidays from Leave Policies."
        searchPlaceholder="Search holidays"
        columns={[
          {
            key: "date",
            header: "Date",
            hideable: false,
            render: (row) => formatDate(row.holidayDate, dateFormat),
            sortValue: (row) => row.holidayDate,
          },
          { key: "name", header: "Holiday", render: (row) => row.name, searchValue: (row) => row.name },
          { key: "scope", header: "Scope", render: (row) => row.scope },
          {
            key: "type",
            header: "Type",
            render: (row) => <Badge>{row.isOptional ? "Optional" : "Mandatory"}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function HolidaysPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HolidaysContent />
    </Suspense>
  );
}
