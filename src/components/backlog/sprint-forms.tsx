"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  cancelPlannedSprintAction,
  createSprintAction,
  deletePlannedSprintAction,
  getSprintStartPreviewAction,
  startSprintAction,
  updateSprintAction,
} from "@/actions/sprints/sprints";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { FormDialog, FormDialogActions } from "@/components/ui/form-dialog";
import { ESTIMATION_METHODS } from "@/lib/project-constants";
import { capacityAggregationLabel } from "@/lib/capacity";

type SprintFormValues = {
  id: string;
  name: string;
  goal: string | null;
  description?: string | null;
  startDate: string | null;
  endDate: string | null;
  capacityPoints: number;
  status: string;
  durationDays?: number | null;
  estimationMethod?: string | null;
  planningNotes?: string | null;
};

function SprintFields({
  prefix,
  sprint,
}: {
  prefix: string;
  sprint?: SprintFormValues;
}) {
  return (
    <>
      <Field label="Sprint name" htmlFor={`${prefix}-name`} required>
        <Input id={`${prefix}-name`} name="name" required defaultValue={sprint?.name ?? ""} />
      </Field>
      <Field label="Goal" htmlFor={`${prefix}-goal`}>
        <Textarea id={`${prefix}-goal`} name="goal" defaultValue={sprint?.goal ?? ""} />
      </Field>
      <Field label="Description" htmlFor={`${prefix}-description`}>
        <Textarea id={`${prefix}-description`} name="description" defaultValue={sprint?.description ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Start date" htmlFor={`${prefix}-start`}>
          <Input id={`${prefix}-start`} name="startDate" type="date" defaultValue={sprint?.startDate ?? ""} />
        </Field>
        <Field label="End date" htmlFor={`${prefix}-end`}>
          <Input id={`${prefix}-end`} name="endDate" type="date" defaultValue={sprint?.endDate ?? ""} />
        </Field>
        <Field label="Capacity points" htmlFor={`${prefix}-capacity`}>
          <Input
            id={`${prefix}-capacity`}
            name="capacityPoints"
            type="number"
            min={0}
            defaultValue={sprint?.capacityPoints ?? 40}
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Duration days" htmlFor={`${prefix}-duration`}>
          <Input
            id={`${prefix}-duration`}
            name="durationDays"
            type="number"
            min={1}
            defaultValue={sprint?.durationDays ?? 14}
          />
        </Field>
        <Field label="Estimation method" htmlFor={`${prefix}-estimation`}>
          <Select
            id={`${prefix}-estimation`}
            name="estimationMethod"
            defaultValue={sprint?.estimationMethod ?? "STORY_POINTS"}
          >
            {ESTIMATION_METHODS.map((method) => (
              <option key={method} value={method}>
                {method.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Planning notes" htmlFor={`${prefix}-notes`}>
        <Textarea id={`${prefix}-notes`} name="planningNotes" defaultValue={sprint?.planningNotes ?? ""} />
      </Field>
    </>
  );
}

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
        description="Plan a sprint name, dates, capacity, and estimation method."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <SprintFields prefix="sprint" />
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

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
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
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Edit sprint"
      title={`Edit ${sprint.name}`}
      description="Update the sprint name, dates, capacity, and notes."
      triggerVariant="secondary"
      triggerSize="sm"
      size="lg"
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <SprintFields prefix={`sprint-edit-${sprint.id}`} sprint={sprint} />
          <FormError message={error} />
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Save sprint" />
        </form>
      )}
    </FormDialog>
  );
}

export function StartSprintButton({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof getSprintStartPreviewAction>> | null>(
    null,
  );

  function openPreview() {
    setError(null);
    startTransition(async () => {
      const result = await getSprintStartPreviewAction(sprintId);
      setPreview(result);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setOpen(true);
    });
  }

  function confirmStart() {
    setError(null);
    startTransition(async () => {
      const result = await startSprintAction(sprintId);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  const data = preview?.success ? preview.data : null;

  return (
    <div className="space-y-2">
      <Button loading={pending && !open} onClick={openPreview}>
        Start sprint
      </Button>
      <Dialog
        open={open}
        title={data ? `Start ${data.sprintName}` : "Start sprint"}
        description="Review commitment, capacity, and warnings before starting."
        onClose={() => {
          if (!pending) {
            setOpen(false);
          }
        }}
      >
        {data ? (
          <div className="space-y-3 text-sm">
            <p>Goal: {data.goal ?? "No goal"}</p>
            <p>
              Dates: {data.startDate ?? "Missing"} → {data.endDate ?? "Missing"}
            </p>
            <p>
              Commitment: {data.committedPoints} / {data.capacityPoints} story points across {data.issueCount}{" "}
              issues
            </p>
            <p className="text-muted-foreground">{capacityAggregationLabel(data.aggregation)}</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>Unassigned: {data.unassignedCount}</li>
              <li>Blocked: {data.blockedCount}</li>
              <li>Unestimated: {data.unestimatedCount}</li>
              {data.overCapacity ? <li className="text-danger">Committed work exceeds capacity.</li> : null}
              {!data.datesComplete ? (
                <li className="text-danger">Start and end dates are required before the sprint can start.</li>
              ) : null}
            </ul>
            <FormError message={error} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button loading={pending} disabled={!data.datesComplete} onClick={confirmStart}>
                Confirm start
              </Button>
            </div>
          </div>
        ) : (
          <FormError message={error} />
        )}
      </Dialog>
      {!open ? <FormError message={error} /> : null}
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

export function CancelPlannedSprintButton({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <ConfirmButton
        label="Cancel sprint"
        title="Cancel this planned sprint?"
        description="The sprint is kept as cancelled history. Planned issues return to the backlog."
        confirmLabel="Cancel sprint"
        destructive
        onConfirm={async () => {
          setError(null);
          const result = await cancelPlannedSprintAction(sprintId);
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
