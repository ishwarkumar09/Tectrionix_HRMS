"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createHolidayAction,
  createLeavePolicyAction,
  createLeaveTypeAction,
  deleteHolidayAction,
} from "@/actions/leave/policies";
import { ACCRUAL_TYPES } from "@/lib/leave-constants";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

function useAdminForm(
  action: (formData: FormData) => Promise<{ success: boolean; error?: string }>,
) {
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
      const result = await action(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save.");
        return;
      }
      form.reset();
      setMessage("Saved.");
      router.refresh();
    });
  }

  return { pending, error, message, onSubmit };
}

export function LeaveTypeForm() {
  const { pending, error, message, onSubmit } = useAdminForm(createLeaveTypeAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Create leave type</h2>
      <input name="name" required placeholder="Name" className={fieldClass} />
      <input name="code" required placeholder="Code" className={fieldClass} />
      <input name="description" placeholder="Description" className={fieldClass} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isPaid" defaultChecked />
        Paid
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="requiresApproval" defaultChecked />
        Requires approval
      </label>
      <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
        {pending ? "Saving..." : "Create type"}
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </form>
  );
}

export function LeavePolicyForm({
  types,
}: {
  types: Array<{ id: string; name: string }>;
}) {
  const { pending, error, message, onSubmit } = useAdminForm(createLeavePolicyAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Create leave policy</h2>
      <input name="name" required placeholder="Policy name" className={fieldClass} />
      <select name="leaveTypeId" required className={fieldClass} defaultValue="">
        <option value="">Leave type</option>
        {types.map((type) => (
          <option key={type.id} value={type.id}>
            {type.name}
          </option>
        ))}
      </select>
      <input name="annualAllowance" type="number" min={0} step="0.5" required placeholder="Annual allowance" className={fieldClass} />
      <input name="carryForwardLimit" type="number" min={0} step="0.5" defaultValue={0} className={fieldClass} />
      <select name="accrualType" className={fieldClass} defaultValue="ANNUAL">
        {ACCRUAL_TYPES.map((type) => (
          <option key={type} value={type}>
            {type}
          </option>
        ))}
      </select>
      <input name="effectiveFrom" type="date" required className={fieldClass} />
      <input name="effectiveTo" type="date" className={fieldClass} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="halfDayAllowed" defaultChecked />
        Half-day allowed
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="requiresReason" defaultChecked />
        Requires reason
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="allowNegativeBalance" />
        Allow negative balance
      </label>
      <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
        {pending ? "Saving..." : "Create policy"}
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </form>
  );
}

export function HolidayForm({
  departments,
}: {
  departments: Array<{ id: string; name: string }>;
}) {
  const { pending, error, message, onSubmit } = useAdminForm(createHolidayAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Add holiday</h2>
      <input name="name" required placeholder="Holiday name" className={fieldClass} />
      <input name="holidayDate" type="date" required className={fieldClass} />
      <select name="scope" className={fieldClass} defaultValue="ORGANIZATION">
        <option value="ORGANIZATION">Organization</option>
        <option value="DEPARTMENT">Department</option>
        <option value="LOCATION">Location</option>
      </select>
      <select name="departmentId" className={fieldClass} defaultValue="">
        <option value="">No department</option>
        {departments.map((department) => (
          <option key={department.id} value={department.id}>
            {department.name}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isOptional" />
        Optional holiday
      </label>
      <button type="submit" disabled={pending} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">
        {pending ? "Saving..." : "Add holiday"}
      </button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </form>
  );
}

export function HolidayDeleteButton({ holidayId }: { holidayId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          await deleteHolidayAction(holidayId);
          router.refresh();
        });
      }}
      className="text-sm underline"
    >
      Delete
    </button>
  );
}
