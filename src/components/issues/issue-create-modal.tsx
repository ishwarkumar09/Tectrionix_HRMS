"use client";

import { FormEvent, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createIssueAction } from "@/actions/issues/issues";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, FormSuccess, Input, Select, Textarea } from "@/components/ui/field";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";
import { issuePriorityLabel, issueTypeLabel } from "@/lib/status-labels";

type Option = { id: string; label: string };

export function IssueCreateModal({
  projectId,
  statuses,
  parents,
  assignees,
  canAssign,
  defaultParentId,
  lockParent = false,
  triggerLabel = "Create issue",
  hideTrigger = false,
  open: controlledOpen,
  onOpenChange,
  onCreated,
}: {
  projectId: string;
  statuses: Option[];
  parents: Option[];
  assignees: Option[];
  canAssign: boolean;
  defaultParentId?: string;
  lockParent?: boolean;
  triggerLabel?: string;
  hideTrigger?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCreated?: (issue: { id: string; issueKey: string }) => void;
}) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function setOpen(next: boolean) {
    onOpenChange?.(next);
    if (controlledOpen === undefined) {
      setUncontrolledOpen(next);
    }
  }

  useEffect(() => {
    function onCreate() {
      if (defaultParentId) {
        return;
      }
      onOpenChange?.(true);
      if (controlledOpen === undefined) {
        setUncontrolledOpen(true);
      }
    }
    window.addEventListener("tectrionix:create-issue", onCreate);
    return () => window.removeEventListener("tectrionix:create-issue", onCreate);
  }, [controlledOpen, defaultParentId, onOpenChange]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    if (lockParent && defaultParentId) {
      formData.set("parentId", defaultParentId);
    }
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await createIssueAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setSuccess(`${result.data.issueKey} created.`);
      onCreated?.(result.data);
      if (!defaultParentId) {
        setOpen(false);
      }
      router.refresh();
    });
  }

  return (
    <>
      {hideTrigger ? null : (
        <Button onClick={() => setOpen(true)}>{triggerLabel}</Button>
      )}
      <Dialog
        open={open}
        title={defaultParentId ? "Add subtask" : "Create issue"}
        description={
          defaultParentId
            ? "Create a child issue under the current parent."
            : "Add a new issue to this project."
        }
        onClose={() => {
          if (!pending) {
            setOpen(false);
          }
        }}
        size="lg"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Title" htmlFor="issue-title" required>
            <Input id="issue-title" name="title" required />
          </Field>
          <Field label="Description" htmlFor="issue-description">
            <Textarea id="issue-description" name="description" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor="issue-type">
              <Select id="issue-type" name="type" defaultValue="TASK">
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {issueTypeLabel(type)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Priority" htmlFor="issue-priority">
              <Select id="issue-priority" name="priority" defaultValue="MEDIUM">
                {ISSUE_PRIORITIES.map((priority) => (
                  <option key={priority} value={priority}>
                    {issuePriorityLabel(priority)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Status" htmlFor="issue-status">
            <Select id="issue-status" name="statusId" defaultValue={statuses[0]?.id ?? ""}>
              {statuses.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </Select>
          </Field>
          {lockParent && defaultParentId ? (
            <input type="hidden" name="parentId" value={defaultParentId} />
          ) : (
            <Field label="Parent issue" htmlFor="issue-parent">
              <Select id="issue-parent" name="parentId" defaultValue={defaultParentId ?? ""}>
                <option value="">No parent</option>
                {parents.map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {parent.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {canAssign ? (
            <Field label="Assignee" htmlFor="issue-assignee">
              <Select id="issue-assignee" name="assigneeId" defaultValue="">
                <option value="">Not assigned</option>
                {assignees.map((assignee) => (
                  <option key={assignee.id} value={assignee.id}>
                    {assignee.label}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Story points" htmlFor="issue-points">
              <Input id="issue-points" name="storyPoints" type="number" min={0} />
            </Field>
            <Field label="Estimate (minutes)" htmlFor="issue-estimate">
              <Input id="issue-estimate" name="estimateMinutes" type="number" min={0} />
            </Field>
            <Field label="Due date" htmlFor="issue-due">
              <Input id="issue-due" name="dueDate" type="date" />
            </Field>
          </div>
          <FormError message={error} />
          <FormSuccess message={success} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              {defaultParentId ? "Done" : "Cancel"}
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Creating..." : defaultParentId ? "Add subtask" : "Create issue"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
