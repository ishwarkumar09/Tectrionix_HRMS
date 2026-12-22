import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ExpenseReviewForm } from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listExpenseClaims } from "@/db/queries/payroll";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function ExpensesContent() {
  const access = await requirePageAccess(["expenses.approve", "expenses.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Expense review is limited to managers and payroll roles." />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const canManage = hasPermission(access.user, "expenses.manage");
  const visibleIds = canManage
    ? null
    : visibleEmployeeIds(access.user, viewer?.id ?? null, links);
  const [claims, dateFormat] = await Promise.all([
    listExpenseClaims(),
    getOrganizationDateFormat(),
  ]);
  const rows = claims.filter((row) => !visibleIds || visibleIds.has(row.employeeId));

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="Expenses"
        description="Review submitted claims for people you are allowed to approve. Approved claims wait for payroll lock."
      />
      <DataTable
        tableId="payroll-expenses"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No expense claims"
        emptyDescription="Submitted claims appear here for review."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.firstName} ${row.lastName} · ${row.employeeCode}`,
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode} ${row.title}`,
          },
          { key: "title", header: "Title", render: (row) => row.title },
          { key: "date", header: "Date", render: (row) => formatDate(row.incurredOn, dateFormat) },
          {
            key: "amount",
            header: "Amount",
            align: "right",
            render: (row) => formatMoney(row.totalAmount),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge tone={row.status === "REJECTED" ? "danger" : row.status === "REIMBURSED" ? "strong" : "neutral"}>
                {payrollStatusLabel(row.status)}
              </Badge>
            ),
          },
          {
            key: "receipt",
            header: "Receipt",
            render: (row) =>
              row.receiptFileName ? (
                <a href={`/api/finance-files/expense/${row.id}`} className="underline-offset-4 hover:underline">
                  {row.receiptFileName}
                </a>
              ) : (
                "—"
              ),
          },
          {
            key: "review",
            header: "Review",
            render: (row) =>
              row.status === "SUBMITTED" ? <ExpenseReviewForm claimId={row.id} /> : (row.reviewNote ?? "—"),
          },
        ]}
      />
    </section>
  );
}

export default function ExpensesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExpensesContent />
    </Suspense>
  );
}
