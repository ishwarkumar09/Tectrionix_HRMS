import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { ProjectCreateIssueAction } from "@/components/projects/project-create-issue-action";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { listBoardIssues, listProjectBoardIssues } from "@/db/queries/board";
import { canUseKanbanBoard } from "@/lib/sprint-planning";
import {
  getProjectById,
  getProjectMembership,
  listProjectMembers,
} from "@/db/queries/projects";
import { getActiveSprint } from "@/db/queries/sprints";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import {
  groupStandupIssues,
  isIssueOverdue,
  overdueIssues,
  recentlyUpdatedIssues,
  standupHighlight,
} from "@/lib/board";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { issuePriorityLabel } from "@/lib/status-labels";
import { requirePageAccess } from "@/lib/page-access";
import { canViewProject } from "@/lib/project-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function StandupContent({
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
        <EmptyState
          title="Permission required"
          description="You do not have permission to view this project."
        />
      </section>
    );
  }

  const { id } = await params;
  const project = await getProjectById(id);
  if (!project || project.archivedAt) {
    return (
      <section className="space-y-6">
        <PageHeader title="Project not found" />
        <EmptyState
          title="No project"
          description="This project does not exist or has been archived."
        />
      </section>
    );
  }

  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Project access required"
          description="Only project members or administrators can open standup."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const assigneeId = firstValue(raw.assigneeId) ?? "";
  const [members, activeSprint, timezone] = await Promise.all([
    listProjectMembers(project.id),
    getActiveSprint(project.id),
    getOrganizationTimezone(),
  ]);
  const today = getLocalWorkDate(new Date(), timezone);
  const dateFormat = await getOrganizationDateFormat();
  const kanbanBoard = canUseKanbanBoard(project.methodology);
  const issues = kanbanBoard
    ? await listProjectBoardIssues(project.id)
    : activeSprint
      ? await listBoardIssues(activeSprint.id)
      : [];
  const groups = groupStandupIssues(issues, assigneeId || undefined);
  const recent = recentlyUpdatedIssues(
    assigneeId ? issues.filter((issue) => issue.assigneeId === assigneeId) : issues,
  );
  const overdue = overdueIssues(
    assigneeId ? issues.filter((issue) => issue.assigneeId === assigneeId) : issues,
    today,
  );

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.name} standup`}
        description={
          activeSprint
            ? `${project.key} · ${activeSprint.name}`
            : `${project.key} · Standup uses the active sprint.`
        }
        actions={
          <>
            <ProjectCreateIssueAction
              projectId={project.id}
              user={access.user}
              memberRole={membership?.role ?? null}
            />
            <Link
              href={`/projects/${project.id}/meetings/new?type=DAILY_STANDUP${activeSprint ? `&sprintId=${activeSprint.id}` : ""}`}
              className={buttonClassName({ variant: "secondary" })}
            >
              Schedule standup
            </Link>
            <Link
              href={`/projects/${project.id}`}
              className={buttonClassName({ variant: "secondary" })}
            >
              Back to project
            </Link>
          </>
        }
      />
      <ProjectSectionNav projectId={project.id} current="standup" />
      {!kanbanBoard && !activeSprint ? (
        <EmptyState
          title="No active sprint"
          description="Start a sprint from the backlog to run standup."
          action={
            <Link href={`/projects/${project.id}/backlog`} className="underline">
              Open backlog
            </Link>
          }
        />
      ) : (
        <>
          <form>
            <FilterBar>
              <select
                name="assigneeId"
                defaultValue={assigneeId}
                aria-label="Assignee"
                className={filterControlClassName}
              >
                <option value="">All team members</option>
                {members.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.name}
                  </option>
                ))}
              </select>
              <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
                Apply
              </button>
            </FilterBar>
          </form>

          <div className="grid gap-4 lg:grid-cols-2">
            <article className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">Recently updated</h2>
              {recent.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No recent updates.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm">
                  {recent.map((issue) => (
                    <li key={issue.id}>
                      <Link href={`/projects/${project.id}?issue=${issue.id}`} className="underline">
                        {issue.issueKey} · {issue.title}
                      </Link>
                      <span className="text-muted-foreground"> · {standupHighlight(issue)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
            <article className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">Overdue</h2>
              {overdue.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No overdue issues.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-sm">
                  {overdue.map((issue) => (
                    <li key={issue.id} className="text-danger">
                      <Link href={`/projects/${project.id}?issue=${issue.id}`} className="underline">
                        {issue.issueKey} · {issue.title}
                      </Link>
                      {issue.dueDate ? ` · Due ${formatDate(issue.dueDate, dateFormat)}` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </div>

          {groups.length === 0 ? (
            <EmptyState
              title="No sprint issues"
              description="Issues in the active sprint will appear here grouped by assignee."
            />
          ) : (
            <div className="space-y-4">
              {groups.map((group) => (
                <article key={group.assigneeId ?? "unassigned"} className="rounded-2xl border border-border bg-card p-5">
                  <h2 className="font-medium">{group.assigneeName}</h2>
                  <ul className="mt-3 space-y-2">
                    {group.issues.map((issue) => {
                      const highlight = standupHighlight(issue);
                      const overdueIssue = isIssueOverdue(issue, today);
                      return (
                        <li
                          key={issue.id}
                          className={`rounded-xl border p-3 text-sm ${
                            issue.isBlocked || overdueIssue ? "border-danger" : "border-border"
                          }`}
                        >
                          <Link
                            href={`/projects/${project.id}?issue=${issue.id}`}
                            className="font-medium underline"
                          >
                            {issue.issueKey} · {issue.title}
                          </Link>
                          <p className="mt-1 text-muted-foreground">
                            {highlight === issue.statusName
                              ? highlight
                              : `${highlight} · ${issue.statusName}`}{" "}
                            · {issuePriorityLabel(issue.priority)}
                            {issue.storyPoints != null ? ` · ${issue.storyPoints} pts` : ""}
                            {overdueIssue ? " · Overdue" : ""}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function ProjectStandupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StandupContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
