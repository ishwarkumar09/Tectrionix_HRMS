"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createDepartmentAction,
  setDepartmentActiveAction,
  updateDepartmentAction,
} from "@/actions/employees/departments";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

type Option = { id: string; label: string };

export function DepartmentCreateForm({ heads }: { heads: Option[] }) {
  return <DepartmentForm heads={heads} />;
}

export function DepartmentEditForm({
  departmentId,
  heads,
  defaults,
}: {
  departmentId: string;
  heads: Option[];
  defaults: { name: string; description: string; headEmployeeId: string };
}) {
  return (
    <DepartmentForm
      departmentId={departmentId}
      heads={heads}
      defaults={defaults}
    />
  );
}

function DepartmentForm({
  departmentId,
  heads,
  defaults,
}: {
  departmentId?: string;
  heads: Option[];
  defaults?: { name: string; description: string; headEmployeeId: string };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const result = departmentId
        ? await updateDepartmentAction(departmentId, formData)
        : await createDepartmentAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage(departmentId ? "Department updated." : "Department created.");
      if (!departmentId) {
        form.reset();
      }
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded-2xl border border-border bg-card p-5"
    >
      <h2 className="text-sm font-medium">
        {departmentId ? "Edit department" : "Create department"}
      </h2>
      <input
        name="name"
        required
        defaultValue={defaults?.name}
        placeholder="Department name"
        className={fieldClass}
      />
      <input
        name="description"
        defaultValue={defaults?.description}
        placeholder="Description"
        className={fieldClass}
      />
      <select
        name="headEmployeeId"
        defaultValue={defaults?.headEmployeeId ?? ""}
        className={fieldClass}
      >
        <option value="">No department head</option>
        {heads.map((head) => (
          <option key={head.id} value={head.id}>
            {head.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="text-sm">{message}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Saving..." : departmentId ? "Save department" : "Create department"}
      </button>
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
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await setDepartmentActiveAction(departmentId, !isActive);
          router.refresh();
        })
      }
      className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-60"
    >
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}
