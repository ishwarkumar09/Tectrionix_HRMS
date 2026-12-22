import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TravelReviewForm } from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listTravelRequests } from "@/db/queries/payroll";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function TravelContent() {
  const access = await requirePageAccess(["expenses.approve", "expenses.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Travel review is limited to managers and payroll roles." />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const canManage = hasPermission(access.user, "expenses.manage");
  const visibleIds = canManage
    ? null
    : visibleEmployeeIds(access.user, viewer?.id ?? null, links);
  const [requests, dateFormat] = await Promise.all([
    listTravelRequests(),
    getOrganizationDateFormat(),
  ]);
  const rows = requests.filter((row) => !visibleIds || visibleIds.has(row.employeeId));

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="Travel"
        description="Review travel requests for people you are allowed to approve."
      />
      <DataTable
        tableId="payroll-travel"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No travel requests"
        emptyDescription="Submitted travel requests appear here for review."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.firstName} ${row.lastName} · ${row.employeeCode}`,
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode} ${row.destination}`,
          },
          { key: "destination", header: "Destination", render: (row) => row.destination },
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
          {
            key: "review",
            header: "Review",
            render: (row) =>
              row.status === "SUBMITTED" ? <TravelReviewForm requestId={row.id} /> : (row.reviewNote ?? "—"),
          },
        ]}
      />
    </section>
  );
}

export default function TravelPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TravelContent />
    </Suspense>
  );
}
