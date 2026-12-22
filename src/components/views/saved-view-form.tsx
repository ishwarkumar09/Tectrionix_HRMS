"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { deleteWorkViewAction, saveWorkViewAction } from "@/actions/views/views";
import { Button } from "@/components/ui/button";
import { Field, controlClassName } from "@/components/ui/field";

export function SavedViewForm({
  projectId,
  viewType,
  queryConfig,
  columns,
}: {
  projectId: string;
  viewType: string;
  queryConfig: Record<string, string>;
  columns: string[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setError(null);
        const formData = new FormData(event.currentTarget);
        const result = await saveWorkViewAction(formData);
        setPending(false);
        if (!result.success) {
          setError(result.error);
          return;
        }
        router.refresh();
      }}
    >
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="viewType" value={viewType} />
      <input type="hidden" name="queryConfig" value={JSON.stringify(queryConfig)} />
      <input type="hidden" name="columns" value={columns.join(",")} />
      <Field label="Saved view name" htmlFor="saved-view-name" required>
        <input id="saved-view-name" name="name" required maxLength={80} className={controlClassName} />
      </Field>
      <Field label="Visibility" htmlFor="saved-view-visibility">
        <select id="saved-view-visibility" name="visibility" className={controlClassName} defaultValue="PRIVATE">
          <option value="PRIVATE">Private</option>
          <option value="SHARED">Shared with project members</option>
        </select>
      </Field>
      <div className="flex items-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving..." : "Save view"}
        </Button>
      </div>
      {error ? <p className="text-sm text-danger md:col-span-4">{error}</p> : null}
    </form>
  );
}

export function DeleteSavedViewButton({
  projectId,
  viewId,
}: {
  projectId: string;
  viewId: string;
}) {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={async () => {
        const formData = new FormData();
        formData.set("projectId", projectId);
        formData.set("viewId", viewId);
        await deleteWorkViewAction(formData);
        router.refresh();
      }}
    >
      Delete
    </Button>
  );
}
