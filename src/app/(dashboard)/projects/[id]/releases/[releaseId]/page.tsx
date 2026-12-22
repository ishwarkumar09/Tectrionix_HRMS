import { Suspense } from "react";
import Link from "next/link";
import {
  GenerateReleaseNotesButton,
  ReleaseChecklistForm,
  ReleaseChecklistToggle,
  ReleaseIssueForm,
  ReleaseUpdateForm,
} from "@/components/delivery/delivery-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  countFailedExecutionsForRelease,
  getReleaseById,
  listReleaseChecklist,
  listReleaseIssues,
} from "@/db/queries/delivery";
import { getProjectById, getProjectMembership, listProjectIssues, listProjectMembers } from "@/db/queries/projects";
import { linkedWorkProgress, releaseReadiness } from "@/lib/delivery";
import { requirePageAccess } from "@/lib/page-access";
import { canManageProject, canViewProject } from "@/lib/project-access";
import { projectIssueHref } from "@/lib/project-issue-href";

async function ReleaseDetailContent({
  params,
}: {
  params: Promise<{ id: string; releaseId: string }>;
}) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view this release." />
      </section>
    );
  }
  const { id, releaseId } = await params;
  const project = await getProjectById(id);
  const release = await getReleaseById(releaseId);
  if (!project || !release || release.projectId !== project.id) {
    return (
      <section className="space-y-6">
        <PageHeader title="Release not found" />
        <EmptyState title="No release" description="This release does not exist in the project." />
      </section>
    );
  }
  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open this release." />
      </section>
    );
  }
  const [linked, checklist, issues, members, failedTests] = await Promise.all([
    listReleaseIssues(release.id),
    listReleaseChecklist(release.id),
    listProjectIssues(project.id, {}),
    listProjectMembers(project.id),
    countFailedExecutionsForRelease(release.id),
  ]);
  const progress = linkedWorkProgress(linked);
  const unresolved = linked.filter((issue) => issue.statusCategory !== "DONE");
  const unresolvedBugs = unresolved.filter((issue) => issue.type === "BUG").length;
  const readiness = releaseReadiness({
    unresolvedCount: unresolved.length,
    unresolvedBugs,
    checklistDone: checklist.filter((item) => item.done).length,
    checklistTotal: checklist.length,
    failedTests,
  });
  const manage = canManageProject(access.user, membership?.role ?? null);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${release.name} · ${release.version}`}
        description={`Readiness ${readiness}. Progress ${progress.completed}/${progress.total} linked items (${progress.percent}%). Each linked issue is counted once.`}
      />
      <ProjectSectionNav projectId={project.id} current="releases" />
      <p className="text-sm">
        <Link href={`/projects/${project.id}/releases`} className="underline">
          All releases
        </Link>
      </p>
      {manage ? (
        <ReleaseUpdateForm
          release={release}
          members={members.map((member) => ({ id: member.userId, label: member.name }))}
        />
      ) : null}
      {manage ? <GenerateReleaseNotesButton releaseId={release.id} /> : null}
      {release.notes ? <pre className="whitespace-pre-wrap rounded-2xl border border-border p-4 text-sm">{release.notes}</pre> : null}
      <section className="space-y-3">
        <h2 className="text-sm font-medium">Linked work</h2>
        {manage ? (
          <ReleaseIssueForm
            releaseId={release.id}
            issues={issues.map((issue) => ({ id: issue.id, label: `${issue.issueKey} · ${issue.title}` }))}
          />
        ) : null}
        {linked.length === 0 ? (
          <EmptyState title="No linked work" description="Add issues that belong to this version." />
        ) : (
          <ul className="space-y-2 text-sm">
            {linked.map((issue) => (
              <li key={issue.id}>
                <Link href={projectIssueHref(project.id, issue.id)} className="underline">
                  {issue.issueKey} · {issue.title}
                </Link>{" "}
                · {issue.statusName}
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-muted-foreground">
          Unresolved: {unresolved.length}. Unresolved bugs: {unresolvedBugs}. Failed tests on this release: {failedTests}.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-sm font-medium">Readiness checklist</h2>
        {checklist.map((item) =>
          manage ? (
            <ReleaseChecklistToggle key={item.id} itemId={item.id} done={item.done} label={item.label} />
          ) : (
            <p key={item.id} className="text-sm">
              {item.done ? "Done" : "Open"} · {item.label}
            </p>
          ),
        )}
        {manage ? <ReleaseChecklistForm releaseId={release.id} /> : null}
      </section>
    </section>
  );
}

export default function ReleaseDetailPage({
  params,
}: {
  params: Promise<{ id: string; releaseId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReleaseDetailContent params={params} />
    </Suspense>
  );
}
