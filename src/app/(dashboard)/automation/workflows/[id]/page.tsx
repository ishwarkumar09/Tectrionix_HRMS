import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RetryRunButton, WorkflowTestForm } from "@/components/automation/automation-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getWorkflow, getWorkflowVersion, listWorkflowRunSteps, listWorkflowRuns } from "@/db/queries/automation";
import { automationStatusLabel, parseWorkflowDefinition } from "@/lib/automation-constants";
import { requirePageAccess } from "@/lib/page-access";

async function WorkflowDetailContent({ id }: { id: string }) {
  const access = await requirePageAccess(["workflows.manage", "workflows.run"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this workflow." />
      </section>
    );
  }
  const workflow = await getWorkflow(id);
  if (!workflow) {
    return (
      <section className="space-y-6">
        <PageHeader title="Workflow not found" />
        <EmptyState title="Missing workflow" description="This workflow is no longer available." />
      </section>
    );
  }
  const version = await getWorkflowVersion(workflow.id, workflow.currentVersion);
  const definition = parseWorkflowDefinition(version?.definition);
  const runs = await listWorkflowRuns(workflow.id);
  const latestSteps = runs[0] ? await listWorkflowRunSteps(runs[0].id) : [];
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Automation"
        title={workflow.name}
        description={workflow.description ?? "Validated workflow definition with execution history."}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <article className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Definition</h2>
            <Badge>{automationStatusLabel(workflow.status)}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">Trigger: {workflow.trigger}</p>
          <p className="text-sm">Approval levels: {definition.approvalLevels}</p>
          <p className="text-sm">Delay hours: {definition.delayHours}</p>
          <div>
            <p className="text-sm font-medium">Conditions</p>
            {definition.conditions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Runs for every matching trigger.</p>
            ) : (
              <ul className="mt-1 list-disc pl-5 text-sm">
                {definition.conditions.map((condition) => (
                  <li key={`${condition.field}-${condition.value}`}>
                    {condition.field} {condition.op} {condition.value}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="text-sm font-medium">Actions</p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {definition.actions.map((action) => (
                <li key={action.key}>
                  {action.key}: {action.params.message}
                </li>
              ))}
            </ul>
          </div>
          <WorkflowTestForm workflowId={workflow.id} />
        </article>
        <article className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="font-semibold">Latest run steps</h2>
          {latestSteps.length === 0 ? (
            <p className="text-sm text-muted-foreground">No execution steps yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {latestSteps.map((step) => (
                <li key={step.id} className="rounded-lg border border-border p-3">
                  {step.actionKey} · {automationStatusLabel(step.status)}
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Execution history</h2>
        {runs.length === 0 ? (
          <EmptyState title="No runs" description="Test this workflow to create the first run." />
        ) : (
          runs.map((run) => (
            <div key={run.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
              <div>
                <p className="font-medium">{automationStatusLabel(run.status)}</p>
                <p className="text-muted-foreground">
                  Attempt {run.attempt}
                  {run.dryRun ? " · Dry run" : ""}
                  {run.error ? ` · ${run.error}` : ""}
                </p>
              </div>
              {run.status === "FAILED" ? <RetryRunButton runId={run.id} /> : null}
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export default async function WorkflowDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkflowDetailContent id={id} />
    </Suspense>
  );
}
