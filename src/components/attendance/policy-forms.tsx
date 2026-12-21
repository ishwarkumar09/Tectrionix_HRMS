"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignAttendancePolicyAction,
  createAttendancePolicyAction,
  updateAttendancePolicyAction,
} from "@/actions/attendance/policies";
import { BREAK_TYPE_LABELS, BREAK_TYPES } from "@/lib/attendance-break-policy";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

const WEEKDAYS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

type PolicyDefaults = {
  name: string;
  timezone: string;
  workStartTime: string;
  workEndTime: string;
  gracePeriodMinutes: number;
  requiredWorkMinutes: number;
  halfDayThresholdMinutes: number | null;
  weekOffDays: number[];
  requireEndBreakBeforeCheckout: boolean;
  unpaidBreakTypes: string[];
  maxBreakMinutes: number | null;
  allowRemoteAttendance: boolean;
  isDefault: boolean;
};

export function AttendancePolicyForm({
  policyId,
  timeZones,
  defaults,
}: {
  policyId?: string;
  timeZones: string[];
  defaults?: PolicyDefaults;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = policyId
        ? await updateAttendancePolicyAction(policyId, formData)
        : await createAttendancePolicyAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage(policyId ? "Policy updated." : "Policy created.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">
        {policyId ? "Edit policy" : "Create policy"}
      </h2>
      <label className="block text-sm">
        Name
        <input name="name" required defaultValue={defaults?.name} className={`${fieldClass} mt-1`} />
      </label>
      <label className="block text-sm">
        Timezone
        <select
          name="timezone"
          defaultValue={defaults?.timezone ?? "Asia/Kolkata"}
          className={`${fieldClass} mt-1`}
        >
          {timeZones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Work start
          <input
            type="time"
            name="workStartTime"
            required
            defaultValue={defaults?.workStartTime ?? "09:30"}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="block text-sm">
          Work end
          <input
            type="time"
            name="workEndTime"
            required
            defaultValue={defaults?.workEndTime ?? "18:30"}
            className={`${fieldClass} mt-1`}
          />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm">
          Grace minutes
          <input
            type="number"
            name="gracePeriodMinutes"
            min={0}
            defaultValue={defaults?.gracePeriodMinutes ?? 15}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="block text-sm">
          Required minutes
          <input
            type="number"
            name="requiredWorkMinutes"
            min={1}
            defaultValue={defaults?.requiredWorkMinutes ?? 480}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="block text-sm">
          Half-day threshold
          <input
            type="number"
            name="halfDayThresholdMinutes"
            min={1}
            defaultValue={defaults?.halfDayThresholdMinutes ?? ""}
            className={`${fieldClass} mt-1`}
          />
        </label>
      </div>
      <fieldset className="space-y-2 text-sm">
        <legend>Week off days</legend>
        <div className="flex flex-wrap gap-3">
          {WEEKDAYS.map((day) => (
            <label key={day.value} className="flex items-center gap-2">
              <input
                type="checkbox"
                name="weekOffDays"
                value={day.value}
                defaultChecked={(defaults?.weekOffDays ?? [0, 6]).includes(day.value)}
              />
              {day.label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2 text-sm">
        <legend>Unpaid break types</legend>
        <div className="flex flex-wrap gap-3">
          {BREAK_TYPES.map((type) => (
            <label key={type} className="flex items-center gap-2">
              <input
                type="checkbox"
                name="unpaidBreakTypes"
                value={type}
                defaultChecked={(defaults?.unpaidBreakTypes ?? [...BREAK_TYPES]).includes(type)}
              />
              {BREAK_TYPE_LABELS[type]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm">
        Maximum break minutes
        <input
          type="number"
          name="maxBreakMinutes"
          min={1}
          defaultValue={defaults?.maxBreakMinutes ?? ""}
          className={`${fieldClass} mt-1`}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="requireEndBreakBeforeCheckout"
          defaultChecked={defaults?.requireEndBreakBeforeCheckout ?? true}
        />
        Require ending a break before check-out
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="allowRemoteAttendance"
          defaultChecked={defaults?.allowRemoteAttendance ?? true}
        />
        Allow remote attendance
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isDefault" defaultChecked={defaults?.isDefault ?? false} />
        Default policy
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Saving..." : policyId ? "Save policy" : "Create policy"}
      </button>
      {error ? (
        <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </form>
  );
}

export function AttendancePolicyAssignForm({
  policies,
  employees,
  departments,
}: {
  policies: Array<{ id: string; name: string }>;
  employees: Array<{ id: string; label: string }>;
  departments: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await assignAttendancePolicyAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage(`Assigned policy to ${result.data.assigned} employee(s).`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Assign policy</h2>
      <label className="block text-sm">
        Policy
        <select name="policyId" required className={`${fieldClass} mt-1`}>
          {policies.map((policy) => (
            <option key={policy.id} value={policy.id}>
              {policy.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Employee
        <select name="employeeId" className={`${fieldClass} mt-1`} defaultValue="">
          <option value="">None</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Department
        <select name="departmentId" className={`${fieldClass} mt-1`} defaultValue="">
          <option value="">None</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Effective from
          <input type="date" name="effectiveFrom" required className={`${fieldClass} mt-1`} />
        </label>
        <label className="block text-sm">
          Effective to
          <input type="date" name="effectiveTo" className={`${fieldClass} mt-1`} />
        </label>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Assigning..." : "Assign policy"}
      </button>
      {error ? (
        <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </form>
  );
}
