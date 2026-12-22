import { Suspense } from "react";
import Link from "next/link";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listProjectActivity } from "@/db/queries/collaboration";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { activityActionLabel } from "@/lib/activity-labels";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { canViewProject } from "@/lib/project-access";
import { projectIssueHref } from "@/lib/project-issue-href";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function ActivityContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view this project." />
      </section>
    );
  }

  const { id } = await params;
  const raw = await searchParams;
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
        <EmptyState title="Project access required" description="Only project members can open project activity." />
      </section>
    );
  }

  const action = firstValue(raw.action) ?? "";
  const actor = firstValue(raw.actor) ?? "";
  const [activity, timezone, dateFormat] = await Promise.all([
    listProjectActivity(project.id),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  const filtered = activity.filter((entry) => {
    if (action && entry.action !== action) {
      return false;
    }
    if (actor && !(entry.actorName ?? "").toLowerCase().includes(actor.toLowerCase())) {
      return false;
    }
    return true;
  });
  const actions = [...new Set(activity.map((entry) => entry.action))];

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.key} activity`}
        description="Issue and project events with actor, action, and timestamp."
      />
      <ProjectSectionNav projectId={project.id} current="activity" />
      <FilterBar>
        <form className="flex flex-wrap gap-2">
          <select name="action" defaultValue={action} className={filterControlClassName} aria-label="Activity type">
            <option value="">All actions</option>
            {actions.map((item) => (
              <option key={item} value={item}>
                {activityActionLabel(item)}
              </option>
            ))}
          </select>
          <input
            name="actor"
            defaultValue={actor}
            placeholder="Actor"
            className={filterControlClassName}
            aria-label="Actor"
          />
          <button type="submit" className="h-9 rounded-lg border border-border px-3 text-sm">
            Filter
          </button>
        </form>
      </FilterBar>
      {filtered.length === 0 ? (
        <EmptyState title="No activity" description="Project events will appear here as work changes." />
      ) : (
        <ul className="space-y-2">
          {filtered.map((entry) => (
            <li key={entry.id} className="rounded-xl border border-border p-3 text-sm">
              <p>
                {entry.actorName ?? "System"} · {activityActionLabel(entry.action)} ·{" "}
                {formatDateTime(entry.createdAt, timezone, dateFormat)}
              </p>
              {entry.issueId && entry.issueKey ? (
                <Link className="underline" href={projectIssueHref(project.id, entry.issueId, "")}>
                  {entry.issueKey}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ProjectActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ActivityContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
