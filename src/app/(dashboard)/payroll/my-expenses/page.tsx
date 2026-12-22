import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ExpenseClaimForm } from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listExpenseCategories, listExpenseClaims } from "@/db/queries/payroll";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { organizationEffectiveDate } from "@/services/employees/history";

async function MyExpensesContent() {
  const access = await requirePageAccess(["expenses.read_self", "expenses.apply"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You can view only your own expense claims." />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My expenses" />
        <EmptyState title="No employee record" description="This account is not linked to an employee." />
      </section>
    );
  }

  const [claims, categories, dateFormat, today] = await Promise.all([
    listExpenseClaims(employee.id),
    listExpenseCategories(),
    getOrganizationDateFormat(),
    organizationEffectiveDate(),
  ]);
  const canApply = hasPermission(access.user, "expenses.apply");

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="My expenses"
        description="Submit claims with an optional receipt. Approved unpaid claims are reimbursed when payroll is locked."
      />
      {canApply ? (
        <ExpenseClaimForm
          today={today}
          categories={categories.map((row) => ({ id: row.id, label: row.name }))}
        />
      ) : null}
      <DataTable
        tableId="my-expenses"
        rows={claims}
        getRowKey={(row) => row.id}
        emptyTitle="No expense claims"
        emptyDescription="Submit a claim for travel, meals, supplies, or other approved spend."
        columns={[
          { key: "title", header: "Title", render: (row) => row.title, searchValue: (row) => row.title },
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
          { key: "note", header: "Review note", render: (row) => row.reviewNote ?? "—" },
        ]}
      />
    </section>
  );
}

export default function MyExpensesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyExpensesContent />
    </Suspense>
  );
}
