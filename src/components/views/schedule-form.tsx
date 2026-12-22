"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateIssueScheduleAction } from "@/actions/views/views";
import { Button } from "@/components/ui/button";
import { controlClassName } from "@/components/ui/field";

export function ScheduleForm({
  issueId,
  issueKey,
  startDate,
  dueDate,
  canEdit,
}: {
  issueId: string;
  issueKey: string;
  startDate: string | null;
  dueDate: string | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!canEdit) {
    return (
      <p className="text-xs text-muted-foreground">
        {startDate ?? "No start"} → {dueDate ?? "No due date"}
      </p>
    );
  }

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const result = await updateIssueScheduleAction(new FormData(event.currentTarget));
        setPending(false);
        if (!result.success) {
          setError(result.error);
          return;
        }
        router.refresh();
      }}
    >
      <input type="hidden" name="issueId" value={issueId} />
      <label className="text-xs">
        <span className="sr-only">{issueKey} start date</span>
        <input type="date" name="startDate" defaultValue={startDate ?? ""} className={controlClassName} />
      </label>
      <label className="text-xs">
        <span className="sr-only">{issueKey} due date</span>
        <input type="date" name="dueDate" defaultValue={dueDate ?? ""} className={controlClassName} />
      </label>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving..." : "Save dates"}
      </Button>
      {error ? <p className="w-full text-xs text-danger">{error}</p> : null}
    </form>
  );
}
