import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { WorkflowCreateForm, WorkflowStatusButton } from "@/components/automation/automation-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listWorkflowRuns, listWorkflows } from "@/db/queries/automation";
import { automationStatusLabel, WORKFLOW_TRIGGERS } from "@/lib/automation-constants";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function WorkflowsContent() {
  const access = await requirePageAccess(["workflows.manage", "workflows.run"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Workflows are limited to authorized administrators." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "workflows.manage");
  const [rows, runs, timezone, dateFormat] = await Promise.all([
    listWorkflows(),
    listWorkflowRuns(),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  const triggerLabel = (key: string) => WORKFLOW_TRIGGERS.find((item) => item.key === key)?.label ?? key;
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Automation"
        title="Workflows"
        description="Configure triggers, conditions, and registered actions. Leave and attendance keep their own approval services."
        actions={manage ? <WorkflowCreateForm /> : null}
      />
      <DataTable
        tableId="workflows"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No workflows"
        emptyDescription="Create a workflow to notify people or open a generic approval when a registered event happens."
        columns={[
          {
            key: "name",
            header: "Name",
            render: (row) => (
              <Link href={`/automation/workflows/${row.id}`} className="font-medium underline">
                {row.name}
              </Link>
            ),
          },
          { key: "trigger", header: "Trigger", render: (row) => triggerLabel(row.trigger) },
          { key: "status", header: "Status", render: (row) => <Badge>{automationStatusLabel(row.status)}</Badge> },
          { key: "version", header: "Version", render: (row) => String(row.currentVersion) },
          {
            key: "actions",
            header: "Actions",
            render: (row) =>
              manage ? (
                <div className="flex flex-wrap gap-2">
                  {row.status !== "ACTIVE" ? <WorkflowStatusButton workflowId={row.id} status="ACTIVE" /> : null}
                  {row.status === "ACTIVE" ? <WorkflowStatusButton workflowId={row.id} status="INACTIVE" /> : null}
                </div>
              ) : null,
          },
        ]}
      />
      <div>
        <h2 className="mb-3 text-lg font-semibold">Recent runs</h2>
        <DataTable
          tableId="workflow-runs"
          rows={runs}
          getRowKey={(row) => row.id}
          emptyTitle="No runs yet"
          emptyDescription="Dry runs and live executions will appear here."
          columns={[
            { key: "workflow", header: "Workflow", render: (row) => row.workflowName },
            { key: "status", header: "Status", render: (row) => automationStatusLabel(row.status) },
            { key: "attempt", header: "Attempt", render: (row) => String(row.attempt) },
            {
              key: "created",
              header: "Started",
              render: (row) => formatDateTime(row.createdAt, timezone, dateFormat),
            },
          ]}
        />
      </div>
    </section>
  );
}

export default function WorkflowsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkflowsContent />
    </Suspense>
  );
}
