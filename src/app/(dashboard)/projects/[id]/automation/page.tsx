import { Suspense } from "react";
import { WorkflowCreateForm, WorkflowStatusButton } from "@/components/automation/automation-forms";
import { TestProjectWorkflowButton } from "@/components/analytics/project-analytics-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listProjectWorkflowRuns, listProjectWorkflows } from "@/db/queries/project-analytics";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { automationStatusLabel, PROJECT_WORKFLOW_TRIGGERS, WORKFLOW_TRIGGERS } from "@/lib/automation-constants";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { canManageAutomation, canViewProject } from "@/lib/project-access";

async function AutomationContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view project automation." />
      </section>
    );
  }
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project || project.archivedAt) {
    return (
      <section className="space-y-6">
        <PageHeader title="Project not found" />
        <EmptyState title="No project" description="This project does not exist or has been archived." />
      </section>
    );
  }
  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open automation." />
      </section>
    );
  }
  const manage = canManageAutomation(access.user, membership?.role ?? null);
  const [rows, runs, timezone, dateFormat] = await Promise.all([
    listProjectWorkflows(project.id),
    listProjectWorkflowRuns(project.id),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  const triggerLabel = (key: string) => WORKFLOW_TRIGGERS.find((item) => item.key === key)?.label ?? key;
  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.name} automation`}
        description="Project workflows use the registered action registry. User-supplied code and SQL are never executed."
        actions={
          manage ? (
            <WorkflowCreateForm
              projectId={project.id}
              triggers={PROJECT_WORKFLOW_TRIGGERS}
              defaultTrigger="issue.created"
            />
          ) : null
        }
      />
      <ProjectSectionNav projectId={project.id} current="automation" />
      <DataTable
        tableId="project-workflows"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No project workflows"
        emptyDescription="Create a workflow to notify people or update work when a registered project event happens."
        columns={[
          { key: "name", header: "Name", render: (row) => row.name },
          { key: "trigger", header: "Trigger", render: (row) => triggerLabel(row.trigger) },
          { key: "status", header: "Status", render: (row) => <Badge>{automationStatusLabel(row.status)}</Badge> },
          {
            key: "actions",
            header: "Actions",
            render: (row) =>
              manage ? (
                <div className="flex flex-wrap gap-2">
                  {row.status !== "ACTIVE" ? <WorkflowStatusButton workflowId={row.id} status="ACTIVE" /> : null}
                  {row.status === "ACTIVE" ? <WorkflowStatusButton workflowId={row.id} status="INACTIVE" /> : null}
                  <TestProjectWorkflowButton workflowId={row.id} />
                </div>
              ) : null,
          },
        ]}
      />
      <div>
        <h2 className="mb-3 text-lg font-semibold">Recent runs</h2>
        <DataTable
          tableId="project-workflow-runs"
          rows={runs}
          getRowKey={(row) => row.id}
          emptyTitle="No runs yet"
          emptyDescription="Dry runs and live executions for this project appear here."
          columns={[
            { key: "workflow", header: "Workflow", render: (row) => row.workflowName },
            { key: "trigger", header: "Trigger", render: (row) => triggerLabel(row.trigger) },
            { key: "status", header: "Status", render: (row) => automationStatusLabel(row.status) },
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

export default function ProjectAutomationPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AutomationContent params={params} />
    </Suspense>
  );
}
