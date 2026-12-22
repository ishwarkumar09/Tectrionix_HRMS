import { Suspense } from "react";
import Link from "next/link";
import { TestCaseForm, TestRunForm, TestSuiteForm } from "@/components/delivery/delivery-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listProjectReleases, listTestCases, listTestRuns, listTestSuites } from "@/db/queries/delivery";
import { getProjectById, getProjectMembership, listProjectIssues } from "@/db/queries/projects";
import { requirePageAccess } from "@/lib/page-access";
import { canCreateIssue, canViewProject } from "@/lib/project-access";

async function QaContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view QA." />
      </section>
    );
  }
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) {
    return (
      <section className="space-y-6">
        <PageHeader title="Project not found" />
        <EmptyState title="No project" description="This project does not exist." />
      </section>
    );
  }
  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open QA." />
      </section>
    );
  }
  const [suites, cases, runs, issues, releases] = await Promise.all([
    listTestSuites(project.id),
    listTestCases(project.id),
    listTestRuns(project.id),
    listProjectIssues(project.id, {}),
    listProjectReleases(project.id),
  ]);
  const contribute = canCreateIssue(access.user, membership?.role ?? null);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.key} QA`}
        description="Test cases and runs stay separate from issue status. Failed tests do not mark bugs fixed."
      />
      <ProjectSectionNav projectId={project.id} current="qa" />
      {contribute ? <TestSuiteForm projectId={project.id} /> : null}
      {contribute ? (
        <TestCaseForm
          projectId={project.id}
          suites={suites.map((suite) => ({ id: suite.id, label: suite.name }))}
          issues={issues.map((issue) => ({ id: issue.id, label: `${issue.issueKey} · ${issue.title}` }))}
        />
      ) : null}
      {contribute ? (
        <TestRunForm
          projectId={project.id}
          releases={releases.map((release) => ({ id: release.id, label: `${release.name} · ${release.version}` }))}
        />
      ) : null}
      <section className="space-y-2">
        <h2 className="text-sm font-medium">Test cases</h2>
        {cases.length === 0 ? (
          <EmptyState title="No test cases" description="Create a case with steps and expected results." />
        ) : (
          <ul className="space-y-2 text-sm">
            {cases.map((testCase) => (
              <li key={testCase.id} className="rounded-xl border border-border px-3 py-2">
                {testCase.caseKey} · {testCase.title} · {testCase.priority}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-medium">Test runs</h2>
        {runs.length === 0 ? (
          <EmptyState title="No test runs" description="Start a run to execute the current cases." />
        ) : (
          <ul className="space-y-2 text-sm">
            {runs.map((run) => (
              <li key={run.id}>
                <Link href={`/projects/${project.id}/qa/runs/${run.id}`} className="underline">
                  {run.name}
                </Link>{" "}
                · {run.status}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export default function ProjectQaPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QaContent params={params} />
    </Suspense>
  );
}
