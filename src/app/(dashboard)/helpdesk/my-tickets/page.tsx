import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TicketCreateForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listHelpdeskCategories, listHelpdeskTickets } from "@/db/queries/experience";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function MyTicketsContent() {
  const access = await requirePageAccess(["helpdesk.read_self", "helpdesk.create"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view helpdesk tickets." />
      </section>
    );
  }
  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My tickets" />
        <EmptyState title="No employee record" description="Link an employee profile to raise HR tickets." />
      </section>
    );
  }
  const [tickets, categories] = await Promise.all([
    listHelpdeskTickets({ employeeId: employee.id }),
    listHelpdeskCategories(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="My tickets"
        description="Raise HR requests for payroll, attendance, leave, benefits, policy, documents, or a confidential grievance."
      />
      {hasPermission(access.user, "helpdesk.create") ? (
        <TicketCreateForm categories={categories.map((category) => ({ id: category.id, label: category.name }))} />
      ) : null}
      <DataTable
        tableId="helpdesk-my-tickets"
        rows={tickets}
        getRowKey={(row) => row.id}
        emptyTitle="No tickets"
        emptyDescription="Your HR requests will appear here."
        columns={[
          {
            key: "ticket",
            header: "Ticket",
            render: (row) => (
              <Link href={`/helpdesk/tickets/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.ticketNumber} · {row.subject}
              </Link>
            ),
            searchValue: (row) => `${row.ticketNumber} ${row.subject}`,
          },
          { key: "category", header: "Category", render: (row) => row.categoryName ?? "General" },
          { key: "priority", header: "Priority", render: (row) => experienceStatusLabel(row.priority) },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{experienceStatusLabel(row.status)}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function MyTicketsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyTicketsContent />
    </Suspense>
  );
}
