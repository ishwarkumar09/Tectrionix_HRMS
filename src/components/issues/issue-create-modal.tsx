"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createIssueAction } from "@/actions/issues/issues";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

type Option = { id: string; label: string };

export function IssueCreateModal({
  projectId,
  statuses,
  parents,
  assignees,
  canAssign,
}: {
  projectId: string;
  statuses: Option[];
  parents: Option[];
  assignees: Option[];
  canAssign: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await createIssueAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground"
      >
        Create issue
      </button>
      {open ? (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={onSubmit} className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-semibold">Create issue</h2>
            <input name="title" required placeholder="Title" className={fieldClass} />
            <textarea name="description" placeholder="Markdown description" className={fieldClass} />
            <div className="grid gap-3 sm:grid-cols-2">
              <select name="type" className={fieldClass} defaultValue="TASK">
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <select name="priority" className={fieldClass} defaultValue="MEDIUM">
                {ISSUE_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </div>
            <select name="statusId" className={fieldClass} defaultValue={statuses[0]?.id ?? ""}>
              {statuses.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </select>
            <select name="parentId" className={fieldClass} defaultValue="">
              <option value="">No parent</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {parent.label}
                </option>
              ))}
            </select>
            {canAssign ? (
              <select name="assigneeId" className={fieldClass} defaultValue="">
                <option value="">Unassigned</option>
                {assignees.map((assignee) => (
                  <option key={assignee.id} value={assignee.id}>
                    {assignee.label}
                  </option>
                ))}
              </select>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <input name="storyPoints" type="number" min={0} placeholder="Points" className={fieldClass} />
              <input name="estimateMinutes" type="number" min={0} placeholder="Estimate min" className={fieldClass} />
              <input name="dueDate" type="date" className={fieldClass} />
            </div>
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-border px-3 py-2 text-sm">
                Cancel
              </button>
              <button type="submit" disabled={pending} className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground">
                {pending ? "Creating..." : "Create"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
