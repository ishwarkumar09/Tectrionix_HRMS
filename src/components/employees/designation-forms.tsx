"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createDesignationAction,
  setDesignationActiveAction,
  updateDesignationAction,
} from "@/actions/employees/designations";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select } from "@/components/ui/field";

type Option = { id: string; label: string };

export function DesignationCreateForm({ departments }: { departments: Option[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Create designation</Button>
      <Dialog
        open={open}
        title="Create designation"
        description="Add a job designation and optional department."
        onClose={() => setOpen(false)}
      >
        <DesignationForm
          departments={departments}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Dialog>
    </>
  );
}

export function DesignationEditForm({
  designationId,
  departments,
  defaults,
}: {
  designationId: string;
  departments: Option[];
  defaults: { name: string; description: string; departmentId: string };
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <Dialog
        open={open}
        title="Edit designation"
        description="Update the designation name, department, or description."
        onClose={() => setOpen(false)}
      >
        <DesignationForm
          designationId={designationId}
          departments={departments}
          defaults={defaults}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Dialog>
    </>
  );
}

function DesignationForm({
  designationId,
  departments,
  defaults,
  onSuccess,
  onCancel,
}: {
  designationId?: string;
  departments: Option[];
  defaults?: { name: string; description: string; departmentId: string };
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const nameId = designationId ? `edit-designation-name-${designationId}` : "designation-name";
  const departmentFieldId = designationId
    ? `edit-designation-department-${designationId}`
    : "designation-department";
  const descriptionId = designationId
    ? `edit-designation-description-${designationId}`
    : "designation-description";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      const result = designationId
        ? await updateDesignationAction(designationId, formData)
        : await createDesignationAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      onSuccess();
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Designation name" htmlFor={nameId} required>
        <Input id={nameId} name="name" required defaultValue={defaults?.name} />
      </Field>
      <Field label="Department" htmlFor={departmentFieldId}>
        <Select
          id={departmentFieldId}
          name="departmentId"
          defaultValue={defaults?.departmentId ?? ""}
        >
          <option value="">All departments</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Description" htmlFor={descriptionId}>
        <Input id={descriptionId} name="description" defaultValue={defaults?.description} />
      </Field>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {pending ? "Saving..." : designationId ? "Save designation" : "Create designation"}
        </Button>
      </div>
    </form>
  );
}

export function DesignationActiveToggle({
  designationId,
  isActive,
}: {
  designationId: string;
  isActive: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          await setDesignationActiveAction(designationId, !isActive);
          router.refresh();
        })
      }
    >
      {isActive ? "Deactivate" : "Activate"}
    </Button>
  );
}
