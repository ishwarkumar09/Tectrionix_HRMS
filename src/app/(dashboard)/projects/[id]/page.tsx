import { Suspense } from "react";
import Link from "next/link";
import { IssueCreateModal } from "@/components/issues/issue-create-modal";
import { IssueDetailDrawer } from "@/components/issues/issue-detail-drawer";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import {
  DeleteTransitionButton,
  ProjectComponentForm,
  ProjectLabelForm,
  ProjectLifecycleForm,
  ProjectMemberForm,
  ProjectSettingsForm,
  RemoveMemberButton,
  WorkflowStatusForm,
  WorkflowTransitionForm,
} from "@/components/projects/project-forms";
import { IssueProgressMeter } from "@/components/issues/issue-progress-meter";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  getIssueDetail,
  getProjectById,
  getProjectMembership,
  listAssignableUsers,
  listProjectIssues,
  listProjectMembers,
  listWorkflowStatuses,
  countProjectIssuesByStatus,
} from "@/db/queries/projects";
import {
  listIssueCollaborators,
  listIssueComponents,
  listIssueLabels,
  listIssueLinks,
  listProjectComponents,
  listProjectLabels,
  listProjectMemberHistory,
  listWorkflowTransitions,
  recordProjectView,
  isWatchingIssue,
} from "@/db/queries/work";
import { listProjectAttachments, listIssueCommentsDetailed, resolveIssueLinksForViewer } from "@/db/queries/collaboration";
import { extractIssueKeys } from "@/lib/collaboration";
import { listDepartments } from "@/db/queries/departments";
import { listBusinessUnits } from "@/db/queries/org-structure";
import { getActiveSprint, listSprintIssues } from "@/db/queries/sprints";
import { aggregateStoryPoints, capacityAggregationLabel } from "@/lib/capacity";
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
  isProjectAdmin,
} from "@/lib/project-access";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";
import { issueListQuerySchema } from "@/lib/validators/projects";
import { projectIssueHref, searchParamsRecordToString } from "@/lib/project-issue-href";
import { issuePriorityLabel, issueTypeLabel, projectRoleLabel, projectStatusLabel, workflowCategoryLabel } from "@/lib/status-labels";
import {
  buildIssueTree,
  getIssueAncestorTrail,
  getProjectHierarchySnapshot,
  listEligibleParentIssues,
  listLinkableChildIssues,
} from "@/db/queries/issue-hierarchy";
import { emptyIssueProgress } from "@/lib/issue-progress";
import { attachHierarchyMeta } from "@/lib/issue-progress-view";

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
        <EmptyState title="Permission required" description="You do not have permission to view this project." />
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
        <EmptyState title="Project access required" description="Only project members or administrators can open this project." />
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
  const current =
    tab === "overview" || tab === "members" || tab === "settings" ? tab : "issues";

  await recordProjectView(project.id, access.user.id);
  const [issues, statuses, members, users, counts, activeSprint, hierarchy, labels, components, transitions, memberHistory, departments, businessUnits] =
    await Promise.all([
      listProjectIssues(project.id, filters),
      listWorkflowStatuses(project.id),
      listProjectMembers(project.id),
      listAssignableUsers(),
      countProjectIssuesByStatus(project.id),
      getActiveSprint(project.id),
      getProjectHierarchySnapshot(project.id),
      listProjectLabels(project.id),
      listProjectComponents(project.id),
      listWorkflowTransitions(project.id),
      listProjectMemberHistory(project.id),
      listDepartments(),
      listBusinessUnits(),
    ]);
  const issuesWithProgress = attachHierarchyMeta(issues, hierarchy.childrenByParent, hierarchy.progressById);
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
  const currentSearch = searchParamsRecordToString(raw);
  const drawer =
    selectedIssue && selectedIssue.projectId === project.id
      ? {
          issue: selectedIssue,
          comments: await (async () => {
            const rows = await listIssueCommentsDetailed(selectedIssue.id);
            const keys = [...new Set(rows.flatMap((comment) => extractIssueKeys(comment.body)))];
            const issueLinks = await resolveIssueLinksForViewer(keys, access.user.id, isProjectAdmin(access.user));
            return rows.map((comment) => ({
              ...comment,
              issueLinks: issueLinks.filter((link) => comment.body.includes(`#${link.issueKey}`)),
            }));
          })(),
          attachments: await listProjectAttachments(project.id, selectedIssue.id),
          childTree: buildIssueTree(selectedIssue.id, hierarchy.rows, hierarchy.childrenByParent, hierarchy.progressById),
          progress: hierarchy.progressById.get(selectedIssue.id) ?? emptyIssueProgress(),
          ancestors: await getIssueAncestorTrail(selectedIssue.id, project.id),
          linkableIssues: await listLinkableChildIssues(project.id, selectedIssue.id),
          parents: await listEligibleParentIssues(project.id, selectedIssue.id),
          watching: await isWatchingIssue(selectedIssue.id, access.user.id),
          labels: await listIssueLabels(selectedIssue.id),
          components: await listIssueComponents(selectedIssue.id),
          links: await listIssueLinks(selectedIssue.id),
          collaborators: await listIssueCollaborators(selectedIssue.id),
        }
      : null;

  return (
    <section className="space-y-6">
      <PageHeader
        title={project.name}
        description={`${project.key} · ${projectStatusLabel(project.status)} · ${project.description ?? "No description"}`}
        actions={
          canCreateIssue(access.user, memberRole) ? (
            <IssueCreateModal
              projectId={project.id}
              statuses={statuses.map((status) => ({ id: status.id, label: status.name }))}
              parents={createParents.map((parent) => ({ id: parent.id, label: `${parent.issueKey} · ${parent.title}` }))}
              assignees={userOptions}
              canAssign={canAssignIssue(access.user, memberRole)}
            />
          ) : null
        }
      />
      <ProjectSectionNav projectId={project.id} current={current} />

      {current === "overview" ? (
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
                  {aggregateStoryPoints(activeSprintIssues, project.capacityAggregation)} / {activeSprint.capacityPoints} story points
                </p>
                <p className="text-xs text-muted-foreground">{capacityAggregationLabel(project.capacityAggregation)}</p>
                <Link href={`/projects/${project.id}/board`} className="underline">
                  Open board
                </Link>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No active sprint. <Link href={`/projects/${project.id}/backlog`} className="underline">Plan sprints</Link>
              </p>
            )}
          </article>
        </div>
      ) : null}

      {current === "issues" ? (
        <>
          <form>
            <FilterBar>
              <input name="q" defaultValue={filters.q} placeholder="Search key or title" aria-label="Search key or title" className={filterControlClassName} />
              <select name="assigneeId" defaultValue={filters.assigneeId ?? ""} aria-label="Assignee" className={filterControlClassName}>
                <option value="">All assignees</option>
                {userOptions.map((user) => (
                  <option key={user.id} value={user.id}>{user.label}</option>
                ))}
              </select>
              <select name="priority" defaultValue={filters.priority ?? ""} aria-label="Priority" className={filterControlClassName}>
                <option value="">All priorities</option>
                {ISSUE_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>{issuePriorityLabel(priority)}</option>
                ))}
              </select>
              <select name="type" defaultValue={filters.type ?? ""} aria-label="Issue type" className={filterControlClassName}>
                <option value="">All types</option>
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>{issueTypeLabel(type)}</option>
                ))}
              </select>
              <select name="statusId" defaultValue={filters.statusId ?? ""} aria-label="Status" className={filterControlClassName}>
                <option value="">All statuses</option>
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>{status.name}</option>
                ))}
              </select>
              <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>Apply</button>
            </FilterBar>
          </form>
          {issuesWithProgress.length === 0 ? (
            <EmptyState title="No issues yet" description="Create an issue to start tracking work in this project." />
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
                { key: "type", header: "Type", render: (row) => issueTypeLabel(row.type) },
                { key: "priority", header: "Priority", render: (row) => <Badge>{issuePriorityLabel(row.priority)}</Badge> },
                { key: "status", header: "Status", render: (row) => <Badge>{row.statusName}</Badge> },
                { key: "assignee", header: "Assignee", render: (row) => row.assigneeName ?? "Not assigned" },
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
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
          )}
        </>
      ) : null}

      {current === "members" ? (
        <div className="space-y-4">
          {manage ? (
            <div className="flex justify-end">
              <ProjectMemberForm projectId={project.id} users={userOptions} />
            </div>
          ) : null}
          <ul className="space-y-2">
            {members.map((member) => (
              <li key={member.userId} className="flex items-center justify-between rounded-2xl border border-border bg-card p-4 text-sm">
                <span>{member.name} · {projectRoleLabel(member.role)}</span>
                {manage ? <RemoveMemberButton projectId={project.id} userId={member.userId} /> : null}
              </li>
            ))}
          </ul>
          <article className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium text-muted">Membership history</h2>
            {memberHistory.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No membership changes recorded yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {memberHistory.map((entry) => (
                  <li key={entry.id}>{entry.userName} · {projectRoleLabel(entry.role)} · {entry.action}</li>
                ))}
              </ul>
            )}
          </article>
        </div>
      ) : null}

      {current === "settings" ? (
        manage ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <ProjectSettingsForm
                project={project}
                users={userOptions}
                departments={departments.map((department) => ({ id: department.id, label: department.name }))}
                businessUnits={businessUnits.map((unit) => ({ id: unit.id, label: unit.name }))}
              />
              <ProjectLifecycleForm projectId={project.id} status={project.status} />
              <WorkflowStatusForm projectId={project.id} />
              <WorkflowTransitionForm projectId={project.id} statuses={statuses.map((status) => ({ id: status.id, name: status.name }))} />
              <ProjectLabelForm projectId={project.id} />
              <ProjectComponentForm projectId={project.id} users={userOptions} />
            </div>
            <article className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">Workflow statuses</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {statuses.map((status) => (
                  <li key={status.id}>{status.name} · {workflowCategoryLabel(status.category)}</li>
                ))}
              </ul>
            </article>
            <article className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">Workflow transitions</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {transitions.map((transition) => (
                  <li key={transition.id} className="flex items-center justify-between gap-2">
                    <span>
                      {statuses.find((status) => status.id === transition.fromStatusId)?.name} → {statuses.find((status) => status.id === transition.toStatusId)?.name}
                    </span>
                    <DeleteTransitionButton transitionId={transition.id} />
                  </li>
                ))}
              </ul>
            </article>
            <article className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">Labels</h2>
              {labels.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No labels yet.</p>
              ) : (
                <ul className="mt-3 space-y-1 text-sm">{labels.map((label) => <li key={label.id}>{label.name}</li>)}</ul>
              )}
            </article>
            <article className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">Components</h2>
              {components.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No components yet.</p>
              ) : (
                <ul className="mt-3 space-y-1 text-sm">{components.map((component) => <li key={component.id}>{component.name}</li>)}</ul>
              )}
            </article>
          </div>
        ) : (
          <EmptyState title="Settings are restricted" description="Only project leads and administrators can change project settings." />
        )
      ) : null}

      {drawer ? (
        <IssueDetailDrawer
          projectId={project.id}
          issue={drawer.issue}
          statuses={statuses.map((status) => ({ id: status.id, label: status.name }))}
          parents={drawer.parents.map((parent) => ({ id: parent.id, label: `${parent.issueKey} · ${parent.title}` }))}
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
          currentUserId={access.user.id}
          mentionMembers={members.map((member) => ({ id: member.userId, name: member.name, email: member.email }))}
          attachments={drawer.attachments}
          canEdit={canUpdateIssue(access.user, memberRole, drawer.issue)}
          canAssign={canAssignIssue(access.user, memberRole)}
          canDelete={canDeleteIssue(access.user, memberRole)}
          canComment={canCommentOnIssue(access.user, memberRole)}
          watching={drawer.watching}
          labels={labels}
          attachedLabelIds={drawer.labels.map((label) => label.id)}
          components={components.map((component) => ({ id: component.id, name: component.name }))}
          attachedComponentIds={drawer.components.map((component) => component.id)}
          links={drawer.links}
          collaborators={drawer.collaborators}
          memberOptions={members.map((member) => ({ id: member.userId, label: member.name }))}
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
