"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createEmployeeAction,
  updateEmployeeAction,
} from "@/actions/employees/employees";
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  WORK_LOCATIONS,
} from "@/lib/hrms-constants";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

type Option = { id: string; label: string };

type EmployeeFormProps = {
  mode: "create" | "edit";
  employeeId?: string;
  departments: Option[];
  designations: Option[];
  managers: Option[];
  defaults?: {
    firstName: string;
    lastName: string;
    workEmail: string;
    phone: string;
    employeeCode: string;
    departmentId: string;
    designationId: string;
    managerId: string;
    joiningDate: string;
    employmentType: string;
    employmentStatus: string;
    workLocation: string;
  };
};

export function EmployeeForm({
  mode,
  employeeId,
  departments,
  designations,
  managers,
  defaults,
}: EmployeeFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    id: string;
    temporaryPassword: string;
  } | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      if (mode === "create") {
        const result = await createEmployeeAction(formData);
        if (!result.success) {
          setError(result.error);
          return;
        }
        setCreated(result.data);
        return;
      }

      if (!employeeId) {
        setError("Employee not found.");
        return;
      }

      const result = await updateEmployeeAction(employeeId, formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.push(`/people/employees/${employeeId}`);
      router.refresh();
    });
  }

  if (created) {
    return (
      <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">Employee created</h2>
        <p className="text-sm text-muted-foreground">
          Share this temporary password once. It will not be shown again.
        </p>
        <p className="rounded-lg border border-border px-3 py-2 font-mono text-sm">
          {created.temporaryPassword}
        </p>
        <button
          type="button"
          onClick={() => router.push(`/people/employees/${created.id}`)}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Open employee profile
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" name="firstName" defaultValue={defaults?.firstName} required />
        <Field label="Last name" name="lastName" defaultValue={defaults?.lastName} required />
        <Field
          label="Work email"
          name="workEmail"
          type="email"
          defaultValue={defaults?.workEmail}
          required
        />
        <Field label="Phone" name="phone" defaultValue={defaults?.phone} />
        <Field
          label="Employee code"
          name="employeeCode"
          defaultValue={defaults?.employeeCode}
          placeholder={mode === "create" ? "Leave blank to auto-generate" : undefined}
        />
        <Field
          label="Joining date"
          name="joiningDate"
          type="date"
          defaultValue={defaults?.joiningDate}
          required
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Department"
          name="departmentId"
          defaultValue={defaults?.departmentId}
          options={departments}
        />
        <SelectField
          label="Designation"
          name="designationId"
          defaultValue={defaults?.designationId}
          options={designations}
        />
        <SelectField
          label="Manager"
          name="managerId"
          defaultValue={defaults?.managerId}
          options={managers}
        />
        <SelectField
          label="Employment type"
          name="employmentType"
          defaultValue={defaults?.employmentType ?? "FULL_TIME"}
          options={EMPLOYMENT_TYPES.map((value) => ({ id: value, label: value }))}
          required
        />
        <SelectField
          label="Employment status"
          name="employmentStatus"
          defaultValue={defaults?.employmentStatus ?? "ACTIVE"}
          options={EMPLOYMENT_STATUSES.map((value) => ({ id: value, label: value }))}
          required
        />
        <SelectField
          label="Work location"
          name="workLocation"
          defaultValue={defaults?.workLocation ?? "OFFICE"}
          options={WORK_LOCATIONS.map((value) => ({ id: value, label: value }))}
          required
        />
      </div>
      {error ? (
        <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Saving..." : mode === "create" ? "Create employee" : "Save employee"}
      </button>
    </form>
  );
}

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required,
  placeholder,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="space-y-2 text-sm font-medium">
      {label}
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        required={required}
        placeholder={placeholder}
        className={fieldClass}
      />
    </label>
  );
}

function SelectField({
  label,
  name,
  defaultValue,
  options,
  required,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  options: Option[];
  required?: boolean;
}) {
  return (
    <label className="space-y-2 text-sm font-medium">
      {label}
      <select
        name={name}
        defaultValue={defaultValue ?? ""}
        required={required}
        className={fieldClass}
      >
        {required ? null : <option value="">None</option>}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
