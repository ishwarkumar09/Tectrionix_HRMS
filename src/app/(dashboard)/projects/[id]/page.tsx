import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { IssueCreateModal } from "@/components/issues/issue-create-modal";
import { ProjectShortcuts } from "@/components/projects/project-shortcuts";
import { IssueDetailDrawer } from "@/components/issues/issue-detail-drawer";
import {
  ProjectMemberForm,
  ProjectSettingsForm,
  RemoveMemberButton,
  WorkflowStatusForm,
} from "@/components/projects/project-forms";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { TabNav } from "@/components/ui/tabs";
import { issuePriorityLabel, issueTypeLabel, projectRoleLabel, workflowCategoryLabel } from "@/lib/status-labels";
import { projectIssueHref, searchParamsRecordToString } from "@/lib/project-issue-href";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import {
  countProjectIssuesByStatus,
  getIssueDetail,
  getProjectById,
  getProjectMembership,
  listAssignableUsers,
  listIssueActivity,
  listIssueComments,
  listProjectIssues,
  listProjectMembers,
  listWorkflowStatuses,
} from "@/db/queries/projects";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { getActiveSprint, listSprintIssues } from "@/db/queries/sprints";
import { getRunningTimeEntry, listTimeEntries } from "@/db/queries/time-tracking";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { canTrackOwnTime } from "@/lib/time-tracking";
import { sumStoryPoints } from "@/lib/sprint-planning";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";
import {
  canAssignIssue,
  canCommentOnIssue,
  canCreateIssue,
  canDeleteIssue,
  canManageProject,
  canUpdateIssue,
  canViewProject,
} from "@/lib/project-access";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";
import { issueListQuerySchema } from "@/lib/validators/projects";
import {
  buildIssueTree,
  getIssueAncestorTrail,
  getProjectHierarchySnapshot,
  listEligibleParentIssues,
  listLinkableChildIssues,
} from "@/db/queries/issue-hierarchy";
import { emptyIssueProgress } from "@/lib/issue-progress";
import { attachHierarchyMeta } from "@/lib/issue-progress-view";
import { IssueProgressMeter } from "@/components/issues/issue-progress-meter";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function ProjectDetailContent({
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
          description="Only project members or administrators can open this project."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const parsed = issueListQuerySchema.safeParse({
    q: firstValue(raw.q) ?? "",
    assigneeId: firstValue(raw.assigneeId) ?? "",
    priority: firstValue(raw.priority) ?? "",
    type: firstValue(raw.type) ?? "",
    statusId: firstValue(raw.statusId) ?? "",
    blocked: firstValue(raw.blocked) ?? "",
    dueDate: firstValue(raw.dueDate) ?? "",
    issue: firstValue(raw.issue) ?? "",
  });
  const filters = parsed.success ? parsed.data : issueListQuerySchema.parse({});
  const tab = firstValue(raw.tab) ?? "issues";

  const [issues, statuses, members, users, counts, activeSprint, hierarchy] = await Promise.all([
    listProjectIssues(project.id, filters),
    listWorkflowStatuses(project.id),
    listProjectMembers(project.id),
    listAssignableUsers(),
    countProjectIssuesByStatus(project.id),
    getActiveSprint(project.id),
    getProjectHierarchySnapshot(project.id),
  ]);
  const issuesWithProgress = attachHierarchyMeta(
    issues,
    hierarchy.childrenByParent,
    hierarchy.progressById,
  );
  const createParents = await listEligibleParentIssues(project.id, null);
  const activeSprintIssues = activeSprint ? await listSprintIssues(activeSprint.id) : [];

  const userOptions = users.map((user) => ({
    userId: user.userId,
    id: user.userId,
    label: `${employeeDisplayName(user)} · ${user.employeeCode}`,
  }));
  const memberRole = membership?.role ?? null;
  const manage = canManageProject(access.user, memberRole);

  const selectedIssue = filters.issue ? await getIssueDetail(filters.issue) : null;
  const employee = await getEmployeeByUserId(access.user.id);
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const today = getLocalWorkDate(new Date(), timezone);
  const currentSearch = searchParamsRecordToString(raw);
  const runningTimer = employee ? await getRunningTimeEntry(employee.id) : null;
  const drawer =
    selectedIssue && selectedIssue.projectId === project.id
      ? {
          issue: selectedIssue,
          comments: await listIssueComments(selectedIssue.id),
          activity: await listIssueActivity(selectedIssue.id),
          timeEntries: await listTimeEntries({ issueId: selectedIssue.id }),
          childTree: buildIssueTree(
            selectedIssue.id,
            hierarchy.rows,
            hierarchy.childrenByParent,
            hierarchy.progressById,
          ),
          progress: hierarchy.progressById.get(selectedIssue.id) ?? emptyIssueProgress(),
          ancestors: await getIssueAncestorTrail(selectedIssue.id, project.id),
          linkableIssues: await listLinkableChildIssues(project.id, selectedIssue.id),
          parents: await listEligibleParentIssues(project.id, selectedIssue.id),
        }
      : null;

  return (
    <section className="space-y-6">
      <PageHeader
        title={project.name}
        description={`${project.key} · ${project.description ?? "No description"}`}
        actions={
          canCreateIssue(access.user, memberRole) ? (
            <IssueCreateModal
              projectId={project.id}
              statuses={statuses.map((status) => ({ id: status.id, label: status.name }))}
              parents={createParents.map((parent) => ({
                id: parent.id,
                label: `${parent.issueKey} · ${parent.title}`,
              }))}
              assignees={userOptions}
              canAssign={canAssignIssue(access.user, memberRole)}
            />
          ) : null
        }
      />
      <ProjectShortcuts projectId={project.id} />
      <TabNav
        current={tab === "" ? "issues" : tab}
        items={[
          { id: "issues", href: `/projects/${project.id}?tab=issues`, label: "Issues" },
          { id: "overview", href: `/projects/${project.id}?tab=overview`, label: "Overview" },
          { id: "members", href: `/projects/${project.id}?tab=members`, label: "Members" },
          { id: "settings", href: `/projects/${project.id}?tab=settings`, label: "Settings" },
          { id: "board", href: `/projects/${project.id}/board`, label: "Board" },
          { id: "backlog", href: `/projects/${project.id}/backlog`, label: "Backlog" },
          { id: "standup", href: `/projects/${project.id}/standup`, label: "Standup" },
        ]}
      />

      {tab === "overview" ? (
        <div className="grid gap-4 md:grid-cols-3">
          {counts.map((row) => (
            <article key={row.statusId} className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">{row.statusName}</h2>
              <p className="mt-2 text-2xl font-semibold">{row.count}</p>
            </article>
          ))}
          <article className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium text-muted">Active sprint</h2>
            {activeSprint ? (
              <div className="mt-2 space-y-1 text-sm">
                <p className="font-medium">{activeSprint.name}</p>
                <p className="text-muted-foreground">
                  {sumStoryPoints(activeSprintIssues)} / {activeSprint.capacityPoints} story points
                </p>
                <Link href={`/projects/${project.id}/backlog`} className="underline">
                  Open backlog
                </Link>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No active sprint.{" "}
                <Link href={`/projects/${project.id}/backlog`} className="underline">
                  Plan sprints
                </Link>
              </p>
            )}
          </article>
        </div>
      ) : null}

      {tab === "issues" || tab === "" ? (
        <>
          <form>
            <FilterBar>
              <input
                name="q"
                defaultValue={filters.q}
                placeholder="Search key or title"
                aria-label="Search key or title"
                className={filterControlClassName}
              />
              <select
                name="assigneeId"
                defaultValue={filters.assigneeId ?? ""}
                aria-label="Assignee"
                className={filterControlClassName}
              >
                <option value="">All assignees</option>
                {userOptions.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.label}
                  </option>
                ))}
              </select>
              <select
                name="priority"
                defaultValue={filters.priority ?? ""}
                aria-label="Priority"
                className={filterControlClassName}
              >
                <option value="">All priorities</option>
                {ISSUE_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {issuePriorityLabel(priority)}
                  </option>
                ))}
              </select>
              <select
                name="type"
                defaultValue={filters.type ?? ""}
                aria-label="Issue type"
                className={filterControlClassName}
              >
                <option value="">All types</option>
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {issueTypeLabel(type)}
                  </option>
                ))}
              </select>
              <select
                name="statusId"
                defaultValue={filters.statusId ?? ""}
                aria-label="Status"
                className={filterControlClassName}
              >
                <option value="">All statuses</option>
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.name}
                  </option>
                ))}
              </select>
              <select
                name="blocked"
                defaultValue={filters.blocked ?? ""}
                aria-label="Blocked"
                className={filterControlClassName}
              >
                <option value="">Blocked: any</option>
                <option value="true">Blocked</option>
                <option value="false">Not blocked</option>
              </select>
              <input
                type="date"
                name="dueDate"
                defaultValue={filters.dueDate ?? ""}
                aria-label="Due date"
                className={filterControlClassName}
              />
              <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
                Apply
              </button>
            </FilterBar>
          </form>
          {issuesWithProgress.length === 0 ? (
            <EmptyState
              title="No issues yet"
              description="Create an issue to start tracking work in this project."
            />
          ) : (
            <DataTable
              tableId={`project-issues-${project.id}`}
              rows={issuesWithProgress}
              getRowKey={(row) => row.id}
              emptyTitle="No issues yet"
              emptyDescription="Create an issue to start tracking work in this project."
              enableSearch={false}
              columns={[
                {
                  key: "issue",
                  header: "Issue",
                  hideable: false,
                  render: (row) => (
                    <Link href={projectIssueHref(project.id, row.id, currentSearch)} className="font-medium underline">
                      {row.parentId ? "↳ " : ""}
                      {row.issueKey} · {row.title}
                    </Link>
                  ),
                  sortValue: (row) => row.issueKey,
                },
                {
                  key: "type",
                  header: "Type",
                  render: (row) => issueTypeLabel(row.type),
                },
                {
                  key: "priority",
                  header: "Priority",
                  render: (row) => <Badge>{issuePriorityLabel(row.priority)}</Badge>,
                },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => <Badge>{row.statusName}</Badge>,
                },
                {
                  key: "assignee",
                  header: "Assignee",
                  render: (row) => row.assigneeName ?? "Not assigned",
                },
                {
                  key: "progress",
                  header: "Progress",
                  render: (row) =>
                    row.totalDescendants > 0 ? (
                      <IssueProgressMeter
                        compact
                        progress={{
                          totalDescendants: row.totalDescendants,
                          completedDescendants: row.completedDescendants,
                          incompleteDescendants: row.totalDescendants - row.completedDescendants,
                          percent: row.progressPercent,
                        }}
                      />
                    ) : row.parentId ? (
                      "Child issue"
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
          )}
        </>
      ) : null}

      {tab === "members" ? (
        <div className="space-y-4">
          {manage ? <ProjectMemberForm projectId={project.id} users={userOptions} /> : null}
          <ul className="space-y-2">
            {members.map((member) => (
              <li
                key={member.userId}
                className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 text-sm"
              >
                <span>
                  {member.name} · {projectRoleLabel(member.role)}
                </span>
                {manage ? (
                  <RemoveMemberButton projectId={project.id} userId={member.userId} />
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === "settings" ? (
        manage ? (
          <div className="space-y-4">
            <ProjectSettingsForm project={project} users={userOptions} />
            <WorkflowStatusForm projectId={project.id} />
            <article className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">Workflow statuses</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {statuses.map((status) => (
                  <li key={status.id}>
                    {status.name} · {workflowCategoryLabel(status.category)}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        ) : (
          <EmptyState
            title="Settings are restricted"
            description="Only project leads and administrators can change project settings."
          />
        )
      ) : null}

      {drawer ? (
        <IssueDetailDrawer
          projectId={project.id}
          issue={drawer.issue}
          statuses={statuses.map((status) => ({ id: status.id, label: status.name }))}
          parents={drawer.parents.map((parent) => ({
            id: parent.id,
            label: `${parent.issueKey} · ${parent.title}`,
          }))}
          assignees={userOptions}
          childTree={drawer.childTree}
          progress={drawer.progress}
          ancestors={drawer.ancestors}
          linkableIssues={drawer.linkableIssues}
          childAccess={Object.fromEntries(
            hierarchy.rows.map((row) => [
              row.id,
              {
                canEdit: canUpdateIssue(access.user, memberRole, row),
                canAssign: canAssignIssue(access.user, memberRole),
                canDelete: canDeleteIssue(access.user, memberRole),
              },
            ]),
          )}
          canCreate={canCreateIssue(access.user, memberRole)}
          comments={drawer.comments}
          activity={drawer.activity}
          canEdit={canUpdateIssue(access.user, memberRole, drawer.issue)}
          canAssign={canAssignIssue(access.user, memberRole)}
          canDelete={canDeleteIssue(access.user, memberRole)}
          canComment={canCommentOnIssue(access.user, memberRole)}
          canTrackTime={canTrackOwnTime(access.user)}
          runningIssueId={runningTimer?.issueId ?? null}
          today={today}
          timezone={timezone}
          dateFormat={dateFormat}
          timeEntries={drawer.timeEntries.map((entry) => ({
            id: entry.id,
            employeeName: entry.employeeName,
            durationMinutes: entry.durationMinutes,
            status: entry.status,
            source: entry.source,
            startedAt: entry.startedAt.toISOString(),
          }))}
        />
      ) : null}
    </section>
  );
}

export default function ProjectDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
