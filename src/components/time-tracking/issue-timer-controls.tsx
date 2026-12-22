"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  startTimerAction,
  stopTimerAction,
  switchTimerAction,
} from "@/actions/time-tracking/time-tracking";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Textarea } from "@/components/ui/field";

export function IssueTimerControls({
  issueId,
  issueLabel,
  runningIssueId,
  canTrack,
}: {
  issueId: string;
  issueLabel?: string;
  runningIssueId: string | null;
  canTrack: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [open, setOpen] = useState(false);

  if (!canTrack) {
    return null;
  }

  const runningHere = runningIssueId === issueId;
  const runningElsewhere = Boolean(runningIssueId && runningIssueId !== issueId);
  const actionLabel = runningHere
    ? "Stop timer"
    : runningElsewhere
      ? "Switch timer here"
      : "Start timer";
  const dialogTitle = runningHere
    ? "Stop timer"
    : runningElsewhere
      ? "Switch timer"
      : "Start timer";

  function closeDialog() {
    if (!pending) {
      setOpen(false);
      setError(null);
    }
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = runningHere
        ? await stopTimerAction({ description })
        : runningElsewhere
          ? await switchTimerAction({ issueId, description })
          : await startTimerAction({ issueId, description });
      if (!result.success) {
        setError(result.error ?? "Unable to update the timer.");
        return;
      }
      setDescription("");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        {actionLabel}
      </Button>
      <Dialog
        open={open}
        title={dialogTitle}
        description={
          issueLabel
            ? issueLabel
            : "Add an optional note for this time entry."
        }
        onClose={closeDialog}
      >
        <div className="space-y-4">
          <Field label="Time description" htmlFor={`timer-description-${issueId}`}>
            <Textarea
              id={`timer-description-${issueId}`}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What are you working on?"
            />
          </Field>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={closeDialog}>
              Cancel
            </Button>
            <Button loading={pending} onClick={submit}>
              {pending ? "Saving..." : actionLabel}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
