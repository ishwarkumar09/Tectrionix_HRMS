"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createSprintAction,
  deletePlannedSprintAction,
  startSprintAction,
  updateSprintAction,
} from "@/actions/sprints/sprints";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";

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
      const result = await createSprintAction(formData);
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
      <Button onClick={() => setOpen(true)}>Create sprint</Button>
      <Dialog
        open={open}
        title="Create sprint"
        description="Plan a sprint name, dates, and capacity."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Sprint name" htmlFor="sprint-name" required>
            <Input id="sprint-name" name="name" required />
          </Field>
          <Field label="Goal" htmlFor="sprint-goal">
            <Textarea id="sprint-goal" name="goal" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Start date" htmlFor="sprint-start">
              <Input id="sprint-start" name="startDate" type="date" />
            </Field>
            <Field label="End date" htmlFor="sprint-end">
              <Input id="sprint-end" name="endDate" type="date" />
            </Field>
            <Field label="Capacity points" htmlFor="sprint-capacity">
              <Input id="sprint-capacity" name="capacityPoints" type="number" min={0} defaultValue={40} />
            </Field>
          </div>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Creating..." : "Create sprint"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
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
    <form onSubmit={onSubmit} className="mt-3 space-y-4">
      <Field label="Sprint name" htmlFor={`sprint-edit-name-${sprint.id}`} required>
        <Input id={`sprint-edit-name-${sprint.id}`} name="name" required defaultValue={sprint.name} />
      </Field>
      <Field label="Goal" htmlFor={`sprint-edit-goal-${sprint.id}`}>
        <Textarea id={`sprint-edit-goal-${sprint.id}`} name="goal" defaultValue={sprint.goal ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Start date" htmlFor={`sprint-edit-start-${sprint.id}`}>
          <Input
            id={`sprint-edit-start-${sprint.id}`}
            name="startDate"
            type="date"
            defaultValue={sprint.startDate ?? ""}
          />
        </Field>
        <Field label="End date" htmlFor={`sprint-edit-end-${sprint.id}`}>
          <Input
            id={`sprint-edit-end-${sprint.id}`}
            name="endDate"
            type="date"
            defaultValue={sprint.endDate ?? ""}
          />
        </Field>
        <Field label="Capacity points" htmlFor={`sprint-edit-capacity-${sprint.id}`}>
          <Input
            id={`sprint-edit-capacity-${sprint.id}`}
            name="capacityPoints"
            type="number"
            min={0}
            defaultValue={sprint.capacityPoints}
          />
        </Field>
      </div>
      <Button type="submit" variant="secondary" loading={pending}>
        Save sprint
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function StartSprintButton({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <Button
        loading={pending}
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
      >
        {pending ? "Starting..." : "Start sprint"}
      </Button>
      <FormError message={error} />
    </div>
  );
}

export function DeletePlannedSprintButton({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <ConfirmButton
        label="Delete planned sprint"
        title="Delete this planned sprint?"
        description="Issues stay in the backlog. Only the planned sprint is removed."
        confirmLabel="Delete sprint"
        destructive
        onConfirm={async () => {
          setError(null);
          const result = await deletePlannedSprintAction(sprintId);
          if (!result.success) {
            setError(result.error);
            return;
          }
          router.refresh();
        }}
      />
      <FormError message={error} />
    </div>
  );
}
