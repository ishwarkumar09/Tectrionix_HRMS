import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TravelRequestForm } from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listTravelRequests } from "@/db/queries/payroll";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function MyTravelContent() {
  const access = await requirePageAccess(["expenses.read_self", "expenses.apply"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You can view only your own travel requests." />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My travel" />
        <EmptyState title="No employee record" description="This account is not linked to an employee." />
      </section>
    );
  }

  const [requests, dateFormat] = await Promise.all([
    listTravelRequests(employee.id),
    getOrganizationDateFormat(),
  ]);
  const canApply = hasPermission(access.user, "expenses.apply");

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="My travel"
        description="Request travel approval before booking. Estimated amounts are not paid until an expense claim is approved."
      />
      {canApply ? <TravelRequestForm /> : null}
      <DataTable
        tableId="my-travel"
        rows={requests}
        getRowKey={(row) => row.id}
        emptyTitle="No travel requests"
        emptyDescription="Submit a destination, dates, and estimated amount for approval."
        columns={[
          { key: "destination", header: "Destination", render: (row) => row.destination, searchValue: (row) => row.destination },
          { key: "purpose", header: "Purpose", render: (row) => row.purpose },
          {
            key: "dates",
            header: "Dates",
            render: (row) =>
              `${formatDate(row.startDate, dateFormat)} – ${formatDate(row.endDate, dateFormat)}`,
          },
          {
            key: "amount",
            header: "Estimate",
            align: "right",
            render: (row) => formatMoney(row.estimatedAmount),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge tone={row.status === "REJECTED" ? "danger" : row.status === "APPROVED" ? "strong" : "neutral"}>
                {payrollStatusLabel(row.status)}
              </Badge>
            ),
          },
          { key: "note", header: "Review note", render: (row) => row.reviewNote ?? "—" },
        ]}
      />
    </section>
  );
}

export default function MyTravelPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyTravelContent />
    </Suspense>
  );
}
