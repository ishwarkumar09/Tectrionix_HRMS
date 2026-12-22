"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignAttendancePolicyAction,
  createAttendancePolicyAction,
  updateAttendancePolicyAction,
} from "@/actions/attendance/policies";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { BREAK_TYPE_LABELS, BREAK_TYPES } from "@/lib/attendance-break-policy";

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
  overtimeEnabled: boolean;
  overtimeAfterMinutes: number;
  minOvertimeMinutes: number;
  overtimeRequiresApproval: boolean;
  flexibleSchedule: boolean;
  crossesMidnight: boolean;
  correctionApprovalLevels: number;
  requireCorrectionAttachment: boolean;
  allowedIpCidrs: string[];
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
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant={policyId ? "secondary" : "primary"}
        size={policyId ? "sm" : "md"}
        onClick={() => setOpen(true)}
      >
        {policyId ? "Edit" : "Create policy"}
      </Button>
      <Dialog
        open={open}
        title={policyId ? "Edit policy" : "Create policy"}
        description="Set work hours, breaks, week offs, and attendance rules."
        onClose={() => setOpen(false)}
        size="lg"
      >
        <AttendancePolicyFields
          policyId={policyId}
          timeZones={timeZones}
          defaults={defaults}
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Dialog>
    </>
  );
}

function AttendancePolicyFields({
  policyId,
  timeZones,
  defaults,
  onSuccess,
  onCancel,
}: {
  policyId?: string;
  timeZones: string[];
  defaults?: PolicyDefaults;
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const fieldPrefix = policyId ? `policy-${policyId}` : "policy";

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = policyId
        ? await updateAttendancePolicyAction(policyId, formData)
        : await createAttendancePolicyAction(formData);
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
      <Field label="Name" htmlFor={`${fieldPrefix}-name`} required>
        <Input id={`${fieldPrefix}-name`} name="name" required defaultValue={defaults?.name} />
      </Field>
      <Field label="Timezone" htmlFor={`${fieldPrefix}-timezone`}>
        <Select id={`${fieldPrefix}-timezone`} name="timezone" defaultValue={defaults?.timezone ?? "Asia/Kolkata"}>
          {timeZones.map((zone) => (
            <option key={zone} value={zone}>
              {zone}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Work start" htmlFor={`${fieldPrefix}-start`} required>
          <Input
            id={`${fieldPrefix}-start`}
            type="time"
            name="workStartTime"
            required
            defaultValue={defaults?.workStartTime ?? "09:30"}
          />
        </Field>
        <Field label="Work end" htmlFor={`${fieldPrefix}-end`} required>
          <Input
            id={`${fieldPrefix}-end`}
            type="time"
            name="workEndTime"
            required
            defaultValue={defaults?.workEndTime ?? "18:30"}
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Grace minutes" htmlFor={`${fieldPrefix}-grace`}>
          <Input
            id={`${fieldPrefix}-grace`}
            type="number"
            name="gracePeriodMinutes"
            min={0}
            defaultValue={defaults?.gracePeriodMinutes ?? 15}
          />
        </Field>
        <Field label="Required minutes" htmlFor={`${fieldPrefix}-required`}>
          <Input
            id={`${fieldPrefix}-required`}
            type="number"
            name="requiredWorkMinutes"
            min={1}
            defaultValue={defaults?.requiredWorkMinutes ?? 480}
          />
        </Field>
        <Field label="Half-day threshold" htmlFor={`${fieldPrefix}-half-day`}>
          <Input
            id={`${fieldPrefix}-half-day`}
            type="number"
            name="halfDayThresholdMinutes"
            min={1}
            defaultValue={defaults?.halfDayThresholdMinutes ?? ""}
          />
        </Field>
      </div>
      <fieldset className="space-y-2 text-sm">
        <legend className="font-medium">Week off days</legend>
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
        <legend className="font-medium">Unpaid break types</legend>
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
      <Field label="Maximum break minutes" htmlFor={`${fieldPrefix}-max-break`}>
        <Input
          id={`${fieldPrefix}-max-break`}
          type="number"
          name="maxBreakMinutes"
          min={1}
          defaultValue={defaults?.maxBreakMinutes ?? ""}
        />
      </Field>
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
        <input
          type="checkbox"
          name="overtimeEnabled"
          defaultChecked={defaults?.overtimeEnabled ?? false}
        />
        Enable overtime
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Overtime after extra minutes" htmlFor={`${fieldPrefix}-ot-after`}>
          <Input
            id={`${fieldPrefix}-ot-after`}
            type="number"
            name="overtimeAfterMinutes"
            min={0}
            defaultValue={defaults?.overtimeAfterMinutes ?? 0}
          />
        </Field>
        <Field label="Minimum overtime minutes" htmlFor={`${fieldPrefix}-ot-min`}>
          <Input
            id={`${fieldPrefix}-ot-min`}
            type="number"
            name="minOvertimeMinutes"
            min={0}
            defaultValue={defaults?.minOvertimeMinutes ?? 30}
          />
        </Field>
        <Field label="Correction approval levels" htmlFor={`${fieldPrefix}-correction-levels`}>
          <Select
            id={`${fieldPrefix}-correction-levels`}
            name="correctionApprovalLevels"
            defaultValue={String(defaults?.correctionApprovalLevels ?? 1)}
          >
            <option value="1">Manager only</option>
            <option value="2">Manager then HR</option>
          </Select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="overtimeRequiresApproval"
          defaultChecked={defaults?.overtimeRequiresApproval ?? true}
        />
        Overtime requires approval
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="flexibleSchedule"
          defaultChecked={defaults?.flexibleSchedule ?? false}
        />
        Flexible schedule
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="crossesMidnight"
          defaultChecked={defaults?.crossesMidnight ?? false}
        />
        Shift can cross midnight
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="requireCorrectionAttachment"
          defaultChecked={defaults?.requireCorrectionAttachment ?? false}
        />
        Require an attachment on correction requests
      </label>
      <Field
        label="Allowed IP ranges"
        htmlFor={`${fieldPrefix}-ip`}
        hint="Comma-separated IPv4 addresses or CIDR ranges. Leave empty to allow every network."
      >
        <Input
          id={`${fieldPrefix}-ip`}
          name="allowedIpCidrs"
          defaultValue={(defaults?.allowedIpCidrs ?? []).join(", ")}
          placeholder="203.0.113.0/24"
        />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isDefault" defaultChecked={defaults?.isDefault ?? false} />
        Default policy
      </label>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {pending ? "Saving..." : policyId ? "Save policy" : "Create policy"}
        </Button>
      </div>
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
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await assignAttendancePolicyAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Assign policy
      </Button>
      <Dialog
        open={open}
        title="Assign policy"
        description="Assign a policy to an employee or department."
        onClose={() => setOpen(false)}
      >
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Policy" htmlFor="assign-policy" required>
        <Select id="assign-policy" name="policyId" required>
          {policies.map((policy) => (
            <option key={policy.id} value={policy.id}>
              {policy.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Employee" htmlFor="assign-employee">
        <Select id="assign-employee" name="employeeId" defaultValue="">
          <option value="">None</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Department" htmlFor="assign-department">
        <Select id="assign-department" name="departmentId" defaultValue="">
          <option value="">None</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Effective from" htmlFor="assign-from" required>
          <Input id="assign-from" type="date" name="effectiveFrom" required />
        </Field>
        <Field label="Effective to" htmlFor="assign-to">
          <Input id="assign-to" type="date" name="effectiveTo" />
        </Field>
      </div>
      <FormError message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {pending ? "Assigning..." : "Assign policy"}
        </Button>
      </div>
    </form>
      </Dialog>
    </>
  );
}
