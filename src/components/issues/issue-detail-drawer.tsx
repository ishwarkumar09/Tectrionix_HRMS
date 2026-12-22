"use client";

import { FormEvent, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  deleteIssueAction,
  setIssueBlockedAction,
  updateIssueAction,
} from "@/actions/issues/issues";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { Field, FormError, FormSuccess, Input, Select, Textarea } from "@/components/ui/field";
import { IssueChildTree, type ChildAccess } from "@/components/issues/issue-child-tree";
import { IssueCreateModal } from "@/components/issues/issue-create-modal";
import { IssueProgressMeter } from "@/components/issues/issue-progress-meter";
import { LinkIssueDialog } from "@/components/issues/link-issue-dialog";
import { IssueWorkPanel } from "@/components/issues/issue-work-panel";
import { IssueCommentThread } from "@/components/issues/issue-comment-thread";
import { AttachmentUploadForm } from "@/components/collaboration/collaboration-forms";
import { IssueTimerControls } from "@/components/time-tracking/issue-timer-controls";
import { ManualTimeForm } from "@/components/time-tracking/manual-time-form";
import { activityActionLabel } from "@/lib/activity-labels";
import { formatDateTime, formatDurationMinutes } from "@/lib/format";
import { projectIssueHref } from "@/lib/project-issue-href";
import type { IssueProgress } from "@/lib/issue-progress";
import type { IssueTreeNode } from "@/lib/issue-tree";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";
import { issuePriorityLabel, issueTypeLabel, timeEntryStatusLabel } from "@/lib/status-labels";

type Option = { id: string; label: string };

export function IssueDetailDrawer({
  projectId,
  issue,
  statuses,
  parents,
  assignees,
  childTree,
  progress,
  ancestors,
  linkableIssues,
  childAccess,
  canCreate,
  comments,
  currentUserId,
  mentionMembers = [],
  attachments = [],
  activity,
  canEdit,
  canAssign,
  canDelete,
  canComment,
  canTrackTime,
  runningIssueId,
  today,
  timezone,
  dateFormat,
  timeEntries,
  watching = false,
  labels = [],
  attachedLabelIds = [],
  components = [],
  attachedComponentIds = [],
  links = [],
  collaborators = [],
  memberOptions = [],
}: {
  projectId: string;
  issue: {
    id: string;
    issueKey: string;
    title: string;
    description: string | null;
    type: string;
    priority: string;
    statusId: string;
    parentId: string | null;
    assigneeId: string | null;
    storyPoints: number | null;
    estimateMinutes: number | null;
    remainingEstimateMinutes?: number | null;
    isBlocked: boolean;
    blockerReason: string | null;
    startDate?: string | null;
    dueDate: string | null;
    acceptanceCriteria?: string | null;
    definitionOfDone?: string | null;
    technicalNotes?: string | null;
    reproductionSteps?: string | null;
    expectedBehavior?: string | null;
    actualBehavior?: string | null;
    environment?: string | null;
    resolutionNotes?: string | null;
    businessRequirements?: string | null;
    resolution?: string | null;
    businessValue?: number | null;
    risk?: string | null;
    complexity?: string | null;
  };
  watching?: boolean;
  labels?: Array<{ id: string; name: string }>;
  attachedLabelIds?: string[];
  components?: Array<{ id: string; name: string }>;
  attachedComponentIds?: string[];
  links?: Array<{
    id: string;
    linkType: string;
    issueId: string;
    issueKey: string;
    title: string;
    direction: string;
    dependencyKind?: string;
  }>;
  collaborators?: Array<{ userId: string; name: string }>;
  memberOptions?: Array<{ id: string; label: string }>;
  statuses: Option[];
  parents: Option[];
  assignees: Option[];
  childTree: IssueTreeNode[];
  progress: IssueProgress;
  ancestors: Array<{ id: string; issueKey: string; title: string }>;
  linkableIssues: Array<{
    id: string;
    issueKey: string;
    title: string;
    type: string;
    statusName: string;
  }>;
  childAccess: Record<string, ChildAccess>;
  canCreate: boolean;
  comments: Array<{
    id: string;
    parentId?: string | null;
    body: string;
    authorId?: string;
    authorName: string;
    editedAt?: Date | string | null;
    deletedAt?: Date | string | null;
    createdAt: Date;
    reactions?: Array<{ userId: string; emoji: string }>;
    issueLinks?: Array<{ issueKey: string; issueId: string; projectId: string; visible: boolean }>;
  }>;
  currentUserId?: string;
  mentionMembers?: Array<{ id: string; name: string; email: string }>;
  attachments?: Array<{ id: string; fileName: string; byteSize: number }>;
  activity: Array<{ id: string; action: string; actorName: string | null; createdAt: Date | string }>;
  canEdit: boolean;
  canAssign: boolean;
  canDelete: boolean;
  canComment: boolean;
  canTrackTime: boolean;
  runningIssueId: string | null;
  today: string;
  timezone: string;
  dateFormat: string;
  timeEntries: Array<{
    id: string;
    employeeName: string;
    durationMinutes: number | null;
    status: string;
    source: string;
    startedAt: string;
  }>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [warningCount, setWarningCount] = useState<number | null>(null);
  const [pendingForm, setPendingForm] = useState<FormData | null>(null);

  function close() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("issue");
    const query = params.toString();
    router.push(query ? `/projects/${projectId}?${query}` : `/projects/${projectId}`);
  }

  function submitUpdate(formData: FormData, acknowledge = false) {
    formData.set("issueId", issue.id);
    formData.set("projectId", projectId);
    if (acknowledge) {
      formData.set("acknowledgeIncompleteDescendants", "true");
    }
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await updateIssueAction(formData);
      if (!result.success) {
        if (result.code === "INCOMPLETE_DESCENDANTS") {
          setPendingForm(formData);
          setWarningCount(result.incompleteDescendants ?? 0);
          return;
        }
        setError(result.error);
        return;
      }
      setWarningCount(null);
      setPendingForm(null);
      setSuccess("Issue saved.");
      router.refresh();
    });
  }

  function onUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitUpdate(new FormData(event.currentTarget));
  }

  function onBlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("issueId", issue.id);
    formData.set("isBlocked", issue.isBlocked ? "false" : "true");
    setError(null);
    startTransition(async () => {
      const result = await setIssueBlockedAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <>
      <Drawer
        open
        title={issue.title}
        onClose={close}
        header={
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{issue.issueKey}</p>
            {ancestors.length > 0 ? (
              <p className="mt-1 text-xs text-muted-foreground">
                {ancestors.map((ancestor, index) => (
                  <span key={ancestor.id}>
                    {index > 0 ? " / " : ""}
                    <Link
                      href={projectIssueHref(projectId, ancestor.id, searchParams.toString())}
                      className="underline"
                    >
                      {ancestor.issueKey} · {ancestor.title}
                    </Link>
                  </span>
                ))}
              </p>
            ) : null}
            <h2 className="text-xl font-semibold">{issue.title}</h2>
            <button
              id="issue-more-actions"
              type="button"
              className="mt-2 text-xs text-muted-foreground underline"
              onClick={() => document.getElementById("drawer-title")?.focus()}
            >
              More actions
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <IssueTimerControls
            issueId={issue.id}
            issueLabel={`${issue.issueKey} · ${issue.title}`}
            runningIssueId={runningIssueId}
            canTrack={canTrackTime}
          />
          {canTrackTime ? (
            <ManualTimeForm
              defaultIssueId={issue.id}
              defaultDate={today}
              issues={[{ id: issue.id, label: `${issue.issueKey} · ${issue.title}` }]}
            />
          ) : null}
          <section>
            <h3 className="text-sm font-medium text-foreground">Time entries</h3>
            {timeEntries.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No time logged on this issue.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {timeEntries.map((entry) => (
                  <li key={entry.id}>
                    {entry.employeeName} · {entry.source === "TIMER" ? "Timer" : "Manual"} ·{" "}
                    {timeEntryStatusLabel(entry.status)}
                    {entry.durationMinutes != null
                      ? ` · ${formatDurationMinutes(entry.durationMinutes)}`
                      : ""}
                    {` · ${formatDateTime(entry.startedAt, timezone, dateFormat)}`}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        {issue.isBlocked ? (
          <p className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">
            Blocked: {issue.blockerReason}
          </p>
        ) : null}
        {canEdit ? (
          <form onSubmit={onUpdate} className="mt-4 space-y-4">
            <Field label="Title" htmlFor="drawer-title" required>
              <Input id="drawer-title" name="title" required defaultValue={issue.title} />
            </Field>
            <Field label="Description" htmlFor="drawer-description">
              <Textarea id="drawer-description" name="description" defaultValue={issue.description ?? ""} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type" htmlFor="drawer-type">
                <Select id="drawer-type" name="type" defaultValue={issue.type}>
                  {ISSUE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {issueTypeLabel(type)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Priority" htmlFor="drawer-priority">
                <Select id="drawer-priority" name="priority" defaultValue={issue.priority}>
                  {ISSUE_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {issuePriorityLabel(priority)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Status" htmlFor="drawer-status">
              <Select id="drawer-status" name="statusId" defaultValue={issue.statusId}>
                {statuses.map((status) => (
                  <option key={status.id} value={status.id}>
                    {status.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Parent issue" htmlFor="drawer-parent">
              <Select id="drawer-parent" name="parentId" defaultValue={issue.parentId ?? ""}>
                <option value="">No parent</option>
                {parents
                  .filter((parent) => parent.id !== issue.id)
                  .map((parent) => (
                    <option key={parent.id} value={parent.id}>
                      {parent.label}
                    </option>
                  ))}
              </Select>
            </Field>
            {canAssign ? (
              <Field label="Assignee" htmlFor="drawer-assignee">
                <Select id="drawer-assignee" name="assigneeId" defaultValue={issue.assigneeId ?? ""}>
                  <option value="">Not assigned</option>
                  {assignees.map((assignee) => (
                    <option key={assignee.id} value={assignee.id}>
                      {assignee.label}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <input type="hidden" name="assigneeId" value={issue.assigneeId ?? ""} />
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Story points" htmlFor="drawer-points">
                <Input
                  id="drawer-points"
                  name="storyPoints"
                  type="number"
                  min={0}
                  defaultValue={issue.storyPoints ?? ""}
                />
              </Field>
              <Field label="Estimate (minutes)" htmlFor="drawer-estimate">
                <Input
                  id="drawer-estimate"
                  name="estimateMinutes"
                  type="number"
                  min={0}
                  defaultValue={issue.estimateMinutes ?? ""}
                />
              </Field>
              <Field label="Due date" htmlFor="drawer-due">
                <Input id="drawer-due" name="dueDate" type="date" defaultValue={issue.dueDate ?? ""} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start date" htmlFor="drawer-start">
                <Input id="drawer-start" name="startDate" type="date" defaultValue={issue.startDate ?? ""} />
              </Field>
              <Field label="Remaining estimate (minutes)" htmlFor="drawer-remaining">
                <Input
                  id="drawer-remaining"
                  name="remainingEstimateMinutes"
                  type="number"
                  min={0}
                  defaultValue={issue.remainingEstimateMinutes ?? ""}
                />
              </Field>
            </div>
            <Field label="Acceptance criteria" htmlFor="drawer-acceptance">
              <Textarea
                id="drawer-acceptance"
                name="acceptanceCriteria"
                defaultValue={issue.acceptanceCriteria ?? ""}
              />
            </Field>
            <Field label="Definition of done" htmlFor="drawer-dod">
              <Textarea id="drawer-dod" name="definitionOfDone" defaultValue={issue.definitionOfDone ?? ""} />
            </Field>
            <Field label="Technical notes" htmlFor="drawer-notes">
              <Textarea id="drawer-notes" name="technicalNotes" defaultValue={issue.technicalNotes ?? ""} />
            </Field>
            {issue.type === "BUG" ? (
              <>
                <Field label="Reproduction steps" htmlFor="drawer-repro">
                  <Textarea
                    id="drawer-repro"
                    name="reproductionSteps"
                    defaultValue={issue.reproductionSteps ?? ""}
                  />
                </Field>
                <Field label="Expected behavior" htmlFor="drawer-expected">
                  <Textarea
                    id="drawer-expected"
                    name="expectedBehavior"
                    defaultValue={issue.expectedBehavior ?? ""}
                  />
                </Field>
                <Field label="Actual behavior" htmlFor="drawer-actual">
                  <Textarea
                    id="drawer-actual"
                    name="actualBehavior"
                    defaultValue={issue.actualBehavior ?? ""}
                  />
                </Field>
                <Field label="Environment" htmlFor="drawer-environment">
                  <Input id="drawer-environment" name="environment" defaultValue={issue.environment ?? ""} />
                </Field>
              </>
            ) : (
              <>
                <input type="hidden" name="reproductionSteps" value={issue.reproductionSteps ?? ""} />
                <input type="hidden" name="expectedBehavior" value={issue.expectedBehavior ?? ""} />
                <input type="hidden" name="actualBehavior" value={issue.actualBehavior ?? ""} />
                <input type="hidden" name="environment" value={issue.environment ?? ""} />
              </>
            )}
            <input type="hidden" name="businessRequirements" value={issue.businessRequirements ?? ""} />
            <input type="hidden" name="resolution" value={issue.resolution ?? ""} />
            <input type="hidden" name="businessValue" value={issue.businessValue ?? ""} />
            <input type="hidden" name="risk" value={issue.risk ?? ""} />
            <input type="hidden" name="complexity" value={issue.complexity ?? ""} />
            <Field label="Resolution notes" htmlFor="drawer-resolution">
              <Textarea
                id="drawer-resolution"
                name="resolutionNotes"
                defaultValue={issue.resolutionNotes ?? ""}
              />
            </Field>
            <Button type="submit" loading={pending}>
              Save issue
            </Button>
          </form>
        ) : (
          <p className="mt-4 whitespace-pre-wrap text-sm">{issue.description ?? "No description."}</p>
        )}
        {canEdit ? (
          <form onSubmit={onBlock} className="mt-4 space-y-3">
            {!issue.isBlocked ? (
              <Field label="Blocker reason" htmlFor="blocker-reason">
                <Input
                  key="blocker-reason"
                  id="blocker-reason"
                  name="blockerReason"
                  defaultValue=""
                />
              </Field>
            ) : (
              <input key="blocker-reason-hidden" type="hidden" name="blockerReason" defaultValue="" />
            )}
            <Button type="submit" variant="secondary" loading={pending}>
              {issue.isBlocked ? "Clear blocker" : "Mark blocked"}
            </Button>
          </form>
        ) : null}
        <IssueWorkPanel
          issueId={issue.id}
          watching={watching}
          labels={labels}
          attachedLabelIds={attachedLabelIds}
          components={components}
          attachedComponentIds={attachedComponentIds}
          links={links}
          linkableIssues={parents.filter((parent) => parent.id !== issue.id)}
          collaborators={collaborators}
          memberOptions={memberOptions}
          canEdit={canEdit}
        />
        <section className="mt-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-foreground">
              Subtasks{progress.totalDescendants > 0 ? ` · ${progress.totalDescendants}` : ""}
            </h3>
            <div className="flex flex-wrap gap-2">
              {canCreate ? (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  Add subtask
                </Button>
              ) : null}
              {canEdit ? <LinkIssueDialog parentId={issue.id} issues={linkableIssues} /> : null}
            </div>
          </div>
          <IssueProgressMeter progress={progress} />
          <IssueChildTree
            projectId={projectId}
            nodes={childTree}
            statuses={statuses}
            assignees={assignees}
            accessById={childAccess}
          />
          {canCreate ? (
            <IssueCreateModal
              projectId={projectId}
              statuses={statuses}
              parents={parents}
              assignees={assignees}
              canAssign={canAssign}
              defaultParentId={issue.id}
              lockParent
              hideTrigger
              open={createOpen}
              onOpenChange={setCreateOpen}
              onCreated={() => setSuccess("Subtask created.")}
            />
          ) : null}
        </section>
        <section className="mt-6">
          <h3 className="text-sm font-medium text-foreground">Attachments</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {attachments.map((file) => (
              <li key={file.id}>
                <a className="underline" href={`/api/project-files/${file.id}`}>
                  {file.fileName}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <AttachmentUploadForm projectId={projectId} issueId={issue.id} />
          </div>
        </section>
        <IssueCommentThread
          issueId={issue.id}
          comments={comments}
          canComment={canComment}
          currentUserId={currentUserId ?? ""}
          members={mentionMembers}
        />
        <section className="mt-6">
          <h3 className="text-sm font-medium text-foreground">Activity</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {activity.map((entry) => (
              <li key={entry.id}>
                {entry.actorName ?? "System"} · {activityActionLabel(entry.action)} ·{" "}
                {formatDateTime(entry.createdAt, timezone, dateFormat)}
              </li>
            ))}
          </ul>
        </section>
        {canDelete ? (
          <div className="mt-6">
            <ConfirmButton
              label="Delete issue"
              title="Delete this issue?"
              description={
                progress.totalDescendants > 0
                  ? "This issue has child issues. Unlink or delete those children first. This cannot be undone."
                  : "This permanently removes the issue and its comments. This cannot be undone."
              }
              confirmLabel="Delete issue"
              destructive
              disabled={pending}
              onConfirm={async () => {
                const result = await deleteIssueAction(issue.id);
                if (!result.success) {
                  setError(result.error);
                  return;
                }
                close();
                router.refresh();
              }}
            />
          </div>
        ) : null}
        <div className="mt-3 space-y-2">
          <FormError message={error} />
          <FormSuccess message={success} />
        </div>
      </Drawer>
      <Dialog
        open={warningCount !== null}
        title="Incomplete descendants"
        onClose={() => {
          setWarningCount(null);
          setPendingForm(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          {warningCount} descendant issue{warningCount === 1 ? "" : "s"} still incomplete.
          Continue to complete only this issue.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setWarningCount(null);
              setPendingForm(null);
            }}
          >
            Cancel
          </Button>
          <Button
            loading={pending}
            disabled={!pendingForm}
            onClick={() => {
              if (pendingForm) {
                submitUpdate(pendingForm, true);
              }
            }}
          >
            Continue
          </Button>
        </div>
      </Dialog>
    </>
  );
}
