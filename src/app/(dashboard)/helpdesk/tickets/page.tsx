import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EscalateOverdueButton } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listHelpdeskTickets } from "@/db/queries/experience";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function TicketQueueContent() {
  const access = await requirePageAccess(["helpdesk.manage", "helpdesk.confidential"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="The HR ticket queue is limited to helpdesk agents." />
      </section>
    );
  }
  const tickets = await listHelpdeskTickets({
    includeConfidential: hasPermission(access.user, "helpdesk.confidential"),
  });
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Helpdesk queue"
        description="Assign, resolve, and escalate HR tickets. Confidential grievances stay hidden unless you have confidential access."
        actions={<EscalateOverdueButton />}
      />
      <DataTable
        tableId="helpdesk-queue"
        rows={tickets}
        getRowKey={(row) => row.id}
        emptyTitle="No tickets"
        emptyDescription="Employee requests will appear here."
        columns={[
          {
            key: "ticket",
            header: "Ticket",
            render: (row) => (
              <Link href={`/helpdesk/tickets/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.ticketNumber} · {row.subject}
              </Link>
            ),
            searchValue: (row) => `${row.ticketNumber} ${row.subject} ${row.firstName} ${row.lastName}`,
          },
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.firstName} ${row.lastName}`,
          },
          { key: "category", header: "Category", render: (row) => row.categoryName ?? "General" },
          { key: "priority", header: "Priority", render: (row) => experienceStatusLabel(row.priority) },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge tone={row.isConfidential ? "strong" : "neutral"}>
                {experienceStatusLabel(row.status)}
                {row.isConfidential ? " · Confidential" : ""}
              </Badge>
            ),
          },
        ]}
      />
    </section>
  );
}

export default function TicketQueuePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TicketQueueContent />
    </Suspense>
  );
}
