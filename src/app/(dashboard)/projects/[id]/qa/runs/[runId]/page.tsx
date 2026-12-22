import { Suspense } from "react";
import Link from "next/link";
import { CreateBugFromTestButton, TestExecutionForm } from "@/components/delivery/delivery-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getTestRunById, listTestExecutions } from "@/db/queries/delivery";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { requirePageAccess } from "@/lib/page-access";
import { canCreateIssue, canViewProject } from "@/lib/project-access";
import { projectIssueHref } from "@/lib/project-issue-href";

async function TestRunContent({
  params,
}: {
  params: Promise<{ id: string; runId: string }>;
}) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view this test run." />
      </section>
    );
  }
  const { id, runId } = await params;
  const project = await getProjectById(id);
  const run = await getTestRunById(runId);
  if (!project || !run || run.projectId !== project.id) {
    return (
      <section className="space-y-6">
        <PageHeader title="Test run not found" />
        <EmptyState title="No test run" description="This run does not exist in the project." />
      </section>
    );
  }
  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open this test run." />
      </section>
    );
  }
  const executions = await listTestExecutions(run.id);
  const contribute = canCreateIssue(access.user, membership?.role ?? null);
  const passed = executions.filter((row) => row.status === "PASS").length;
  const failed = executions.filter((row) => row.status === "FAIL").length;

  return (
    <section className="space-y-6">
      <PageHeader
        title={run.name}
        description={`${passed} passed, ${failed} failed, ${executions.length} total. Failed tests do not change bug status.`}
      />
      <ProjectSectionNav projectId={project.id} current="qa" />
      <p className="text-sm">
        <Link href={`/projects/${project.id}/qa`} className="underline">
          All QA
        </Link>
      </p>
      {executions.length === 0 ? (
        <EmptyState title="No executions" description="Create test cases before starting a run." />
      ) : (
        <ul className="space-y-3">
          {executions.map((execution) => (
            <li key={execution.id} className="space-y-2 rounded-2xl border border-border p-4">
              <p className="font-medium">
                {execution.caseKey} · {execution.title}
              </p>
              <p className="text-sm text-muted-foreground">{execution.status.replaceAll("_", " ")}</p>
              {contribute ? (
                <TestExecutionForm
                  key={`${execution.id}-${execution.status}-${execution.actualResults ?? ""}`}
                  executionId={execution.id}
                  status={execution.status}
                  actualResults={execution.actualResults}
                />
              ) : null}
              {execution.bugIssueId ? (
                <Link href={projectIssueHref(project.id, execution.bugIssueId)} className="text-sm underline">
                  Open linked bug
                </Link>
              ) : execution.status === "FAIL" && contribute ? (
                <CreateBugFromTestButton executionId={execution.id} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function TestRunPage({
  params,
}: {
  params: Promise<{ id: string; runId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TestRunContent params={params} />
    </Suspense>
  );
}
