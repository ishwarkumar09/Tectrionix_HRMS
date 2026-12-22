"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { upsertBoardWipLimitAction } from "@/actions/sprints/sprints";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";

export function WipLimitForm({
  projectId,
  statuses,
  limits,
}: {
  projectId: string;
  statuses: Array<{ id: string; name: string }>;
  limits: Record<string, number>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await upsertBoardWipLimitAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2 rounded-2xl border border-border bg-card p-4">
      <Field label="Column" htmlFor="wip-status">
        <select
          id="wip-status"
          name="statusId"
          className="h-9 rounded-lg border border-input-border bg-input px-3 text-sm"
          defaultValue={statuses[0]?.id}
        >
          {statuses.map((status) => (
            <option key={status.id} value={status.id}>
              {status.name}
              {limits[status.id] != null ? ` · WIP ${limits[status.id]}` : ""}
            </option>
          ))}
        </select>
      </Field>
      <Field label="WIP limit" htmlFor="wip-limit">
        <Input id="wip-limit" name="wipLimit" type="number" min={0} defaultValue={0} />
      </Field>
      <Button type="submit" variant="secondary" loading={pending}>
        Save WIP limit
      </Button>
      <FormError message={error} />
    </form>
  );
}
