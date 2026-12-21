"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createDesignationAction,
  setDesignationActiveAction,
  updateDesignationAction,
} from "@/actions/employees/designations";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

type Option = { id: string; label: string };

export function DesignationCreateForm({ departments }: { departments: Option[] }) {
  return <DesignationForm departments={departments} />;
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
  return (
    <DesignationForm
      designationId={designationId}
      departments={departments}
      defaults={defaults}
    />
  );
}

function DesignationForm({
  designationId,
  departments,
  defaults,
}: {
  designationId?: string;
  departments: Option[];
  defaults?: { name: string; description: string; departmentId: string };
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
      const result = designationId
        ? await updateDesignationAction(designationId, formData)
        : await createDesignationAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage(designationId ? "Designation updated." : "Designation created.");
      if (!designationId) {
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
        {designationId ? "Edit designation" : "Create designation"}
      </h2>
      <input
        name="name"
        required
        defaultValue={defaults?.name}
        placeholder="Designation name"
        className={fieldClass}
      />
      <select
        name="departmentId"
        defaultValue={defaults?.departmentId ?? ""}
        className={fieldClass}
      >
        <option value="">All departments</option>
        {departments.map((department) => (
          <option key={department.id} value={department.id}>
            {department.label}
          </option>
        ))}
      </select>
      <input
        name="description"
        defaultValue={defaults?.description}
        placeholder="Description"
        className={fieldClass}
      />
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
        {pending ? "Saving..." : designationId ? "Save designation" : "Create designation"}
      </button>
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
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await setDesignationActiveAction(designationId, !isActive);
          router.refresh();
        })
      }
      className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-60"
    >
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}
