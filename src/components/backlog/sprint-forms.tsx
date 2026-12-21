"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createSprintAction,
  deletePlannedSprintAction,
  startSprintAction,
  updateSprintAction,
} from "@/actions/sprints/sprints";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

type SprintFormValues = {
  id: string;
  name: string;
  goal: string | null;
  startDate: string | null;
  endDate: string | null;
  capacityPoints: number;
  status: string;
};

export function SprintCreateForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("projectId", projectId);
    setError(null);
    startTransition(async () => {
      const result = await createSprintAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Create sprint</h2>
      <input name="name" required placeholder="Sprint name" className={fieldClass} />
      <textarea name="goal" placeholder="Goal" className={fieldClass} />
      <div className="grid gap-3 sm:grid-cols-3">
        <input name="startDate" type="date" className={fieldClass} />
        <input name="endDate" type="date" className={fieldClass} />
        <input
          name="capacityPoints"
          type="number"
          min={0}
          defaultValue={40}
          placeholder="Capacity"
          className={fieldClass}
        />
      </div>
      <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
        {pending ? "Creating..." : "Create sprint"}
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function SprintEditForm({
  projectId,
  sprint,
}: {
  projectId: string;
  sprint: SprintFormValues;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("projectId", projectId);
    formData.set("sprintId", sprint.id);
    setError(null);
    startTransition(async () => {
      const result = await updateSprintAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 space-y-3">
      <input name="name" required defaultValue={sprint.name} className={fieldClass} />
      <textarea name="goal" defaultValue={sprint.goal ?? ""} className={fieldClass} />
      <div className="grid gap-3 sm:grid-cols-3">
        <input name="startDate" type="date" defaultValue={sprint.startDate ?? ""} className={fieldClass} />
        <input name="endDate" type="date" defaultValue={sprint.endDate ?? ""} className={fieldClass} />
        <input
          name="capacityPoints"
          type="number"
          min={0}
          defaultValue={sprint.capacityPoints}
          className={fieldClass}
        />
      </div>
      <button type="submit" disabled={pending} className="rounded-lg border border-border px-3 py-2 text-sm">
        Save sprint
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </form>
  );
}

export function StartSprintButton({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await startSprintAction(sprintId);
            if (!result.success) {
              setError(result.error);
              return;
            }
            router.refresh();
          });
        }}
        className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
      >
        {pending ? "Starting..." : "Start sprint"}
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}

export function DeletePlannedSprintButton({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await deletePlannedSprintAction(sprintId);
            if (!result.success) {
              setError(result.error);
              return;
            }
            router.refresh();
          });
        }}
        className="text-sm text-danger underline"
      >
        Delete planned sprint
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
