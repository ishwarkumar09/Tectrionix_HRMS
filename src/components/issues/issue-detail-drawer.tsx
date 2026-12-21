"use client";

import { FormEvent, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addIssueCommentAction,
  deleteIssueAction,
  setIssueBlockedAction,
  updateIssueAction,
} from "@/actions/issues/issues";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

type Option = { id: string; label: string };

export function IssueDetailDrawer({
  projectId,
  issue,
  statuses,
  parents,
  assignees,
  childrenIssues,
  comments,
  activity,
  canEdit,
  canAssign,
  canDelete,
  canComment,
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
    isBlocked: boolean;
    blockerReason: string | null;
    dueDate: string | null;
  };
  statuses: Option[];
  parents: Option[];
  assignees: Option[];
  childrenIssues: Array<{ id: string; issueKey: string; title: string }>;
  comments: Array<{ id: string; body: string; authorName: string; createdAt: Date }>;
  activity: Array<{ id: string; action: string; actorName: string | null; createdAt: Date }>;
  canEdit: boolean;
  canAssign: boolean;
  canDelete: boolean;
  canComment: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function close() {
    router.push(`/projects/${projectId}`);
  }

  function onUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("issueId", issue.id);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await updateIssueAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function onComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("issueId", issue.id);
    setError(null);
    startTransition(async () => {
      const result = await addIssueCommentAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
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
    <div className="fixed inset-0 z-30 flex justify-end bg-black/40">
      <aside className="h-full w-full max-w-xl overflow-y-auto border-l border-border bg-card p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">{issue.issueKey}</p>
            <h2 className="text-xl font-semibold">{issue.title}</h2>
          </div>
          <button type="button" onClick={close} className="rounded-lg border border-border px-3 py-1.5 text-sm">
            Close
          </button>
        </div>
        {issue.isBlocked ? (
          <p className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">
            Blocked: {issue.blockerReason}
          </p>
        ) : null}
        {canEdit ? (
          <form onSubmit={onUpdate} className="mt-4 space-y-3">
            <input name="title" required defaultValue={issue.title} className={fieldClass} />
            <textarea name="description" defaultValue={issue.description ?? ""} className={fieldClass} />
            <div className="grid gap-3 sm:grid-cols-2">
              <select name="type" defaultValue={issue.type} className={fieldClass}>
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <select name="priority" defaultValue={issue.priority} className={fieldClass}>
                {ISSUE_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>
            <select name="statusId" defaultValue={issue.statusId} className={fieldClass}>
              {statuses.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </select>
            <select name="parentId" defaultValue={issue.parentId ?? ""} className={fieldClass}>
              <option value="">No parent</option>
              {parents
                .filter((parent) => parent.id !== issue.id)
                .map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {parent.label}
                  </option>
                ))}
            </select>
            {canAssign ? (
              <select name="assigneeId" defaultValue={issue.assigneeId ?? ""} className={fieldClass}>
                <option value="">Unassigned</option>
                {assignees.map((assignee) => (
                  <option key={assignee.id} value={assignee.id}>
                    {assignee.label}
                  </option>
                ))}
              </select>
            ) : (
              <input type="hidden" name="assigneeId" value={issue.assigneeId ?? ""} />
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              <input name="storyPoints" type="number" min={0} defaultValue={issue.storyPoints ?? ""} className={fieldClass} />
              <input name="estimateMinutes" type="number" min={0} defaultValue={issue.estimateMinutes ?? ""} className={fieldClass} />
              <input name="dueDate" type="date" defaultValue={issue.dueDate ?? ""} className={fieldClass} />
            </div>
            <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
              Save issue
            </button>
          </form>
        ) : (
          <p className="mt-4 whitespace-pre-wrap text-sm">{issue.description ?? "No description."}</p>
        )}
        {canEdit ? (
          <form onSubmit={onBlock} className="mt-4 space-y-2">
            {!issue.isBlocked ? (
              <input
                key="blocker-reason"
                name="blockerReason"
                defaultValue=""
                placeholder="Blocker reason"
                className={fieldClass}
              />
            ) : (
              <input key="blocker-reason-hidden" type="hidden" name="blockerReason" defaultValue="" />
            )}
            <button type="submit" disabled={pending} className="rounded-lg border border-border px-3 py-2 text-sm">
              {issue.isBlocked ? "Clear blocker" : "Mark blocked"}
            </button>
          </form>
        ) : null}
        <section className="mt-6">
          <h3 className="text-sm font-medium text-muted">Subtasks</h3>
          {childrenIssues.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No subtasks.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {childrenIssues.map((child) => (
                <li key={child.id}>
                  <Link href={`/projects/${projectId}?issue=${child.id}`} className="underline">
                    {child.issueKey} · {child.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="mt-6">
          <h3 className="text-sm font-medium text-muted">Comments</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {comments.map((comment) => (
              <li key={comment.id} className="rounded-xl border border-border p-3">
                <p className="font-medium">{comment.authorName}</p>
                <p className="whitespace-pre-wrap">{comment.body}</p>
              </li>
            ))}
          </ul>
          {canComment ? (
            <form onSubmit={onComment} className="mt-3 space-y-2">
              <textarea name="body" required placeholder="Add a comment" className={fieldClass} />
              <button type="submit" disabled={pending} className="rounded-lg border border-border px-3 py-2 text-sm">
                Comment
              </button>
            </form>
          ) : null}
        </section>
        <section className="mt-6">
          <h3 className="text-sm font-medium text-muted">Activity</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {activity.map((entry) => (
              <li key={entry.id}>
                {entry.actorName ?? "System"} · {entry.action}
              </li>
            ))}
          </ul>
        </section>
        {canDelete ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              startTransition(async () => {
                const result = await deleteIssueAction(issue.id);
                if (!result.success) {
                  setError(result.error);
                  return;
                }
                close();
                router.refresh();
              });
            }}
            className="mt-6 text-sm text-danger underline"
          >
            Delete issue
          </button>
        ) : null}
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      </aside>
    </div>
  );
}
