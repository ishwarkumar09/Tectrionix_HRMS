"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  updateTimeEntryAction,
  voidTimeEntryAction,
} from "@/actions/time-tracking/time-tracking";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { formatDateTime, formatDurationMinutes } from "@/lib/format";
import { timeEntryStatusLabel } from "@/lib/status-labels";

type Entry = {
  id: string;
  issueKey: string;
  issueTitle: string;
  projectName: string;
  employeeName: string;
  startedAt: string;
  durationMinutes: number | null;
  description: string | null;
  source: string;
  status: string;
  canEdit: boolean;
  billable?: boolean;
  timesheetId?: string | null;
};

export function TimeEntryList({
  entries,
  timezone,
  dateFormat,
}: {
  entries: Entry[];
  timezone: string;
  dateFormat: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Entry | null>(null);

  if (entries.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
        No time entries yet. Start a timer or add a manual entry.
      </p>
    );
  }

  function closeEditor() {
    if (!pending) {
      setEditing(null);
      setError(null);
    }
  }

  function onUpdate(event: FormEvent<HTMLFormElement>, entryId: string) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("entryId", entryId);
    setError(null);
    startTransition(async () => {
      const result = await updateTimeEntryAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setEditing(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {entries.map((entry) => (
          <li key={entry.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="font-medium">
              {entry.issueKey} · {entry.issueTitle}
            </p>
            <p className="text-muted-foreground">
              {entry.projectName} · {entry.employeeName} · {entry.source === "TIMER" ? "Timer" : "Manual"} ·{" "}
              {timeEntryStatusLabel(entry.status)}
              {entry.durationMinutes != null
                ? ` · ${formatDurationMinutes(entry.durationMinutes)}`
                : " · Running"}
              {` · ${formatDateTime(entry.startedAt, timezone, dateFormat)}`}
              {entry.billable === false ? " · Non-billable" : ""}
              {entry.timesheetId ? " · Locked on timesheet" : ""}
            </p>
            {entry.description ? <p className="mt-1">{entry.description}</p> : null}
            {entry.canEdit ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setError(null);
                    setEditing(entry);
                  }}
                >
                  Edit
                </Button>
                <ConfirmButton
                  label="Remove"
                  title="Remove this time entry?"
                  description="This time will no longer count toward logged hours."
                  confirmLabel="Remove entry"
                  destructive
                  disabled={pending}
                  onConfirm={async () => {
                    setError(null);
                    const result = await voidTimeEntryAction(entry.id);
                    if (!result.success) {
                      setError(result.error);
                      return;
                    }
                    router.refresh();
                  }}
                />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {error && !editing ? <FormError message={error} /> : null}
      <Dialog
        open={Boolean(editing)}
        title="Edit time entry"
        description={
          editing
            ? `${editing.issueKey} · ${editing.issueTitle}`
            : "Update the logged duration and description."
        }
        onClose={closeEditor}
      >
        {editing ? (
          <form onSubmit={(event) => onUpdate(event, editing.id)} className="space-y-4">
            <Field label="Duration (minutes)" htmlFor="edit-entry-duration" required>
              <Input
                id="edit-entry-duration"
                name="durationMinutes"
                type="number"
                min={1}
                max={1440}
                required
                defaultValue={editing.durationMinutes ?? 1}
              />
            </Field>
            <Field label="Description" htmlFor="edit-entry-description">
              <Textarea
                id="edit-entry-description"
                name="description"
                defaultValue={editing.description ?? ""}
              />
            </Field>
            <FormError message={error} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={pending} onClick={closeEditor}>
                Cancel
              </Button>
              <Button type="submit" loading={pending}>
                {pending ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </form>
        ) : null}
      </Dialog>
    </div>
  );
}
