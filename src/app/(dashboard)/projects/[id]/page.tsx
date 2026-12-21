import { Suspense } from "react";
import Link from "next/link";
import { IssueCreateModal } from "@/components/issues/issue-create-modal";
import { IssueDetailDrawer } from "@/components/issues/issue-detail-drawer";
import {
  ProjectMemberForm,
  ProjectSettingsForm,
  RemoveMemberButton,
  WorkflowStatusForm,
} from "@/components/projects/project-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import {
  countProjectIssuesByStatus,
  getIssueDetail,
  getProjectById,
  getProjectMembership,
  listAssignableUsers,
  listIssueActivity,
  listIssueChildren,
  listIssueComments,
  listProjectIssueParents,
  listProjectIssues,
  listProjectMembers,
  listWorkflowStatuses,
} from "@/db/queries/projects";
import { getActiveSprint, listSprintIssues } from "@/db/queries/sprints";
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

  const [issues, statuses, members, users, parents, counts, activeSprint] = await Promise.all([
    listProjectIssues(project.id, filters),
    listWorkflowStatuses(project.id),
    listProjectMembers(project.id),
    listAssignableUsers(),
    listProjectIssueParents(project.id),
    countProjectIssuesByStatus(project.id),
    getActiveSprint(project.id),
  ]);
  const activeSprintIssues = activeSprint ? await listSprintIssues(activeSprint.id) : [];

  const userOptions = users.map((user) => ({
    userId: user.userId,
    id: user.userId,
    label: `${employeeDisplayName(user)} · ${user.employeeCode}`,
  }));
  const memberRole = membership?.role ?? null;
  const manage = canManageProject(access.user, memberRole);

  const selectedIssue = filters.issue ? await getIssueDetail(filters.issue) : null;
  const drawer =
    selectedIssue && selectedIssue.projectId === project.id
      ? {
          issue: selectedIssue,
          children: await listIssueChildren(selectedIssue.id),
          comments: await listIssueComments(selectedIssue.id),
          activity: await listIssueActivity(selectedIssue.id),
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
              parents={parents.map((parent) => ({
                id: parent.id,
                label: `${parent.issueKey} · ${parent.title}`,
              }))}
              assignees={userOptions}
              canAssign={canAssignIssue(access.user, memberRole)}
            />
          ) : null
        }
      />
      <div className="flex flex-wrap gap-2">
        {[
          ["issues", "Issues"],
          ["overview", "Overview"],
          ["members", "Members"],
          ["settings", "Settings"],
        ].map(([value, label]) => (
          <Link
            key={value}
            href={`/projects/${project.id}?tab=${value}`}
            className={`rounded-lg px-3 py-1.5 text-sm ${
              tab === value ? "bg-primary text-primary-foreground" : "border border-border"
            }`}
          >
            {label}
          </Link>
        ))}
        <Link
          href={`/projects/${project.id}/backlog`}
          className="rounded-lg border border-border px-3 py-1.5 text-sm"
        >
          Backlog
        </Link>
      </div>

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
                className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
              />
              <select
                name="assigneeId"
                defaultValue={filters.assigneeId ?? ""}
                className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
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
                className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
              >
                <option value="">All priorities</option>
                {ISSUE_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
              <select
                name="type"
                defaultValue={filters.type ?? ""}
                className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
              >
                <option value="">All types</option>
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <select
                name="statusId"
                defaultValue={filters.statusId ?? ""}
                className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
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
                className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
              >
                <option value="">Blocked: any</option>
                <option value="true">Blocked</option>
                <option value="false">Not blocked</option>
              </select>
              <input
                type="date"
                name="dueDate"
                defaultValue={filters.dueDate ?? ""}
                className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
              />
              <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm">
                Apply
              </button>
            </FilterBar>
          </form>
          {issues.length === 0 ? (
            <EmptyState
              title="No issues yet"
              description="Create an issue to start tracking work in this project."
            />
          ) : (
            <ul className="space-y-3">
              {issues.map((issue) => (
                <li key={issue.id}>
                  <Link
                    href={`/projects/${project.id}?issue=${issue.id}`}
                    className="block rounded-2xl border border-border bg-card p-4 text-sm"
                  >
                    <p className="font-medium">
                      {issue.issueKey} · {issue.title}
                    </p>
                    <p className="text-muted-foreground">
                      {issue.type} · {issue.priority} · {issue.statusName}
                      {issue.assigneeName ? ` · ${issue.assigneeName}` : ""}
                      {issue.isBlocked ? " · Blocked" : ""}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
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
                  {member.name} · {member.role}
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
                    {status.name} · {status.category}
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
          parents={parents.map((parent) => ({
            id: parent.id,
            label: `${parent.issueKey} · ${parent.title}`,
          }))}
          assignees={userOptions}
          childrenIssues={drawer.children}
          comments={drawer.comments}
          activity={drawer.activity}
          canEdit={canUpdateIssue(access.user, memberRole, drawer.issue)}
          canAssign={canAssignIssue(access.user, memberRole)}
          canDelete={canDeleteIssue(access.user, memberRole)}
          canComment={canCommentOnIssue(access.user, memberRole)}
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
    <Suspense fallback={<p className="text-sm text-muted">Loading project...</p>}>
      <ProjectDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
