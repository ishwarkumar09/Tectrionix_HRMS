"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { completeSprintAction } from "@/actions/sprints/sprints";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/field";

type HistoryIssue = {
  id: string;
  issueKey: string;
  title: string;
  storyPoints: number | null;
};

export function CompleteSprintModal({
  sprintId,
  sprintName,
  completed,
  unfinished,
  nextPlannedSprintName,
}: {
  sprintId: string;
  sprintName: string;
  completed: HistoryIssue[];
  unfinished: HistoryIssue[];
  nextPlannedSprintName: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("sprintId", sprintId);
    setError(null);
    startTransition(async () => {
      const result = await completeSprintAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Complete sprint
      </Button>
      <Dialog
        open={open}
        title={`Complete ${sprintName}`}
        description="Review completed and unfinished issues before closing this sprint."
        onClose={() => {
          if (!pending) {
            setOpen(false);
          }
        }}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <section>
            <h3 className="text-sm font-medium">Completed issues ({completed.length})</h3>
            {completed.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No completed issues.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {completed.map((issue) => (
                  <li key={issue.id}>
                    {issue.issueKey} · {issue.title}
                    {issue.storyPoints != null ? ` · ${issue.storyPoints} pts` : ""}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h3 className="text-sm font-medium">Unfinished issues ({unfinished.length})</h3>
            {unfinished.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Every issue in this sprint is done.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {unfinished.map((issue) => (
                  <li key={issue.id}>
                    {issue.issueKey} · {issue.title}
                    {issue.storyPoints != null ? ` · ${issue.storyPoints} pts` : ""}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <fieldset className="space-y-2 text-sm">
            <legend className="font-medium">Move unfinished issues to</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="destination" value="backlog" defaultChecked />
              Backlog
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="destination"
                value="next"
                disabled={!nextPlannedSprintName}
              />
              {nextPlannedSprintName
                ? `Next planned sprint · ${nextPlannedSprintName}`
                : "Next planned sprint (none available)"}
            </label>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Completing..." : "Complete sprint"}
            </Button>
          </div>
          <FormError message={error} />
        </form>
      </Dialog>
    </>
  );
}
