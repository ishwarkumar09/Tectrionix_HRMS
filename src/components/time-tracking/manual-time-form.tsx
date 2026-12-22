"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createManualTimeEntryAction } from "@/actions/time-tracking/time-tracking";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select } from "@/components/ui/field";

export function ManualTimeForm({
  issues,
  defaultIssueId,
  defaultDate,
  presentation = "inline",
}: {
  issues: Array<{ id: string; label: string }>;
  defaultIssueId?: string;
  defaultDate: string;
  presentation?: "inline" | "dialog";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const fieldPrefix = presentation === "dialog" ? "manual-dialog" : "manual";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await createManualTimeEntryAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setOpen(false);
      router.refresh();
    });
  }

  if (issues.length === 0) {
    return presentation === "dialog" ? null : (
      <p className="text-sm text-muted-foreground">
        Assign an issue to yourself before logging manual time.
      </p>
    );
  }

  const form = (
    <form onSubmit={onSubmit} className="space-y-4">
      {presentation === "inline" ? (
        <h2 className="text-sm font-medium text-foreground">Add manual time</h2>
      ) : null}
      <Field label="Issue" htmlFor={`${fieldPrefix}-issue`} required>
        <Select
          id={`${fieldPrefix}-issue`}
          name="issueId"
          required
          defaultValue={defaultIssueId ?? issues[0]?.id}
        >
          {issues.map((issue) => (
            <option key={issue.id} value={issue.id}>
              {issue.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Work date" htmlFor={`${fieldPrefix}-date`} required>
          <Input
            id={`${fieldPrefix}-date`}
            name="workDate"
            type="date"
            required
            defaultValue={defaultDate}
          />
        </Field>
        <Field label="Duration (minutes)" htmlFor={`${fieldPrefix}-duration`} required>
          <Input
            id={`${fieldPrefix}-duration`}
            name="durationMinutes"
            type="number"
            min={1}
            max={1440}
            required
          />
        </Field>
      </div>
      <Field label="Description" htmlFor={`${fieldPrefix}-description`}>
        <Input id={`${fieldPrefix}-description`} name="description" />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="billable" defaultChecked />
        Billable
      </label>
      <FormError message={error} />
      <div className={presentation === "dialog" ? "flex justify-end gap-2" : ""}>
        {presentation === "dialog" ? (
          <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" loading={pending}>
          {pending ? "Saving..." : "Save time"}
        </Button>
      </div>
    </form>
  );

  if (presentation === "dialog") {
    return (
      <>
        <Button onClick={() => setOpen(true)}>Add manual time</Button>
        <Dialog
          open={open}
          title="Add manual time"
          description="Log time against an assigned issue."
          onClose={() => setOpen(false)}
        >
          {form}
        </Dialog>
      </>
    );
  }

  return form;
}
