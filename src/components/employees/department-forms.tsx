"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createDepartmentAction,
  setDepartmentActiveAction,
  updateDepartmentAction,
} from "@/actions/employees/departments";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select } from "@/components/ui/field";

type Option = { id: string; label: string };

export function DepartmentCreateForm({
  heads,
  parents = [],
}: {
  heads: Option[];
  parents?: Option[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Create department</Button>
      <Dialog
        open={open}
        title="Create department"
        description="Add a department and optional department head."
        onClose={() => setOpen(false)}
      >
        <DepartmentForm
          heads={heads}
          parents={parents}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Dialog>
    </>
  );
}

export function DepartmentEditForm({
  departmentId,
  heads,
  parents = [],
  defaults,
}: {
  departmentId: string;
  heads: Option[];
  parents?: Option[];
  defaults: {
    name: string;
    description: string;
    headEmployeeId: string;
    parentDepartmentId: string;
  };
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <Dialog
        open={open}
        title="Edit department"
        description="Update the department name, description, or head."
        onClose={() => setOpen(false)}
      >
        <DepartmentForm
          departmentId={departmentId}
          heads={heads}
          parents={parents}
          defaults={defaults}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Dialog>
    </>
  );
}

function DepartmentForm({
  departmentId,
  heads,
  parents = [],
  defaults,
  onSuccess,
  onCancel,
}: {
  departmentId?: string;
  heads: Option[];
  parents?: Option[];
  defaults?: {
    name: string;
    description: string;
    headEmployeeId: string;
    parentDepartmentId: string;
  };
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const nameId = departmentId ? `edit-department-name-${departmentId}` : "department-name";
  const descriptionId = departmentId
    ? `edit-department-description-${departmentId}`
    : "department-description";
  const headId = departmentId ? `edit-department-head-${departmentId}` : "department-head";
  const parentId = departmentId
    ? `edit-department-parent-${departmentId}`
    : "department-parent";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      const result = departmentId
        ? await updateDepartmentAction(departmentId, formData)
        : await createDepartmentAction(formData);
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
      <Field label="Department name" htmlFor={nameId} required>
        <Input id={nameId} name="name" required defaultValue={defaults?.name} />
      </Field>
      <Field label="Description" htmlFor={descriptionId}>
        <Input id={descriptionId} name="description" defaultValue={defaults?.description} />
      </Field>
      <Field label="Parent department" htmlFor={parentId}>
        <Select
          id={parentId}
          name="parentDepartmentId"
          defaultValue={defaults?.parentDepartmentId ?? ""}
        >
          <option value="">No parent department</option>
          {parents
            .filter((parent) => parent.id !== departmentId)
            .map((parent) => (
              <option key={parent.id} value={parent.id}>
                {parent.label}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Department head" htmlFor={headId}>
        <Select id={headId} name="headEmployeeId" defaultValue={defaults?.headEmployeeId ?? ""}>
          <option value="">No department head</option>
          {heads.map((head) => (
            <option key={head.id} value={head.id}>
              {head.label}
            </option>
          ))}
        </Select>
      </Field>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {pending ? "Saving..." : departmentId ? "Save department" : "Create department"}
        </Button>
      </div>
    </form>
  );
}

export function DepartmentActiveToggle({
  departmentId,
  isActive,
}: {
  departmentId: string;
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
          await setDepartmentActiveAction(departmentId, !isActive);
          router.refresh();
        })
      }
    >
      {isActive ? "Deactivate" : "Activate"}
    </Button>
  );
}
