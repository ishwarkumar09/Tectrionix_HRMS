"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignRosterDayAction,
  assignShiftAction,
  createShiftAction,
  reviewShiftSwapAction,
  setShiftActiveAction,
  submitShiftSwapAction,
} from "@/actions/workforce/shifts";
import { reviewOvertimeAction, submitOvertimeAction } from "@/actions/workforce/overtime";
import { reviewTimesheetAction, submitTimesheetAction } from "@/actions/workforce/timesheets";
import {
  adjustLeaveBalanceAction,
  createLeaveBlackoutAction,
  deleteLeaveBlackoutAction,
} from "@/actions/leave/adjustments";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { SHIFT_CATEGORIES, shiftCategoryLabel } from "@/lib/workforce-constants";

const WEEKDAYS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

type Option = { id: string; label: string };

function useActionForm(
  action: (formData: FormData) => Promise<{ success: boolean; error?: string }>,
  onSuccess?: () => void,
) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await action(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save.");
        return;
      }
      form.reset();
      onSuccess?.();
      router.refresh();
    });
  }

  return { pending, error, onSubmit };
}

export function ShiftCreateForm() {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(createShiftAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>Create shift</Button>
      <Dialog open={open} title="Create shift" description="Define hours, category, week offs, and staffing." onClose={() => setOpen(false)} size="lg">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="shift-name" required>
              <Input id="shift-name" name="name" required />
            </Field>
            <Field label="Code" htmlFor="shift-code" required>
              <Input id="shift-code" name="code" required />
            </Field>
          </div>
          <Field label="Category" htmlFor="shift-category">
            <Select id="shift-category" name="category" defaultValue="GENERAL">
              {SHIFT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {shiftCategoryLabel(category)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start" htmlFor="shift-start" required>
              <Input id="shift-start" name="startTime" type="time" required defaultValue="09:30" />
            </Field>
            <Field label="End" htmlFor="shift-end" required>
              <Input id="shift-end" name="endTime" type="time" required defaultValue="18:30" />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Break minutes" htmlFor="shift-break">
              <Input id="shift-break" name="breakMinutes" type="number" min={0} defaultValue={60} />
            </Field>
            <Field label="Minimum staffing" htmlFor="shift-staffing">
              <Input id="shift-staffing" name="minStaffing" type="number" min={0} defaultValue={0} />
            </Field>
          </div>
          <fieldset className="space-y-2 text-sm">
            <legend className="font-medium">Week off days</legend>
            <div className="flex flex-wrap gap-3">
              {WEEKDAYS.map((day) => (
                <label key={day.value} className="flex items-center gap-2">
                  <input type="checkbox" name="weekOffDays" value={day.value} defaultChecked={day.value === 0 || day.value === 6} />
                  {day.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="crossesMidnight" />
            Crosses midnight
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="overtimeEligible" defaultChecked />
            Overtime eligible
          </label>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={pending}>{pending ? "Saving..." : "Create shift"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function ShiftActiveToggle({ shiftId, isActive }: { shiftId: string; isActive: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          await setShiftActiveAction(shiftId, !isActive);
          router.refresh();
        })
      }
    >
      {isActive ? "Deactivate" : "Activate"}
    </Button>
  );
}

export function ShiftAssignForm({
  shifts,
  employees,
  departments,
}: {
  shifts: Option[];
  employees: Option[];
  departments: Option[];
}) {
  const { pending, error, onSubmit } = useActionForm(assignShiftAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-5">
      <Select name="shiftId" required defaultValue="">
        <option value="">Shift</option>
        {shifts.map((shift) => (
          <option key={shift.id} value={shift.id}>{shift.label}</option>
        ))}
      </Select>
      <Select name="employeeId" defaultValue="">
        <option value="">Employee</option>
        {employees.map((employee) => (
          <option key={employee.id} value={employee.id}>{employee.label}</option>
        ))}
      </Select>
      <Select name="departmentId" defaultValue="">
        <option value="">Department</option>
        {departments.map((department) => (
          <option key={department.id} value={department.id}>{department.label}</option>
        ))}
      </Select>
      <Input name="effectiveFrom" type="date" required />
      <Input name="effectiveTo" type="date" />
      <div className="md:col-span-5 flex items-center justify-between gap-3">
        <FormError message={error} />
        <Button type="submit" loading={pending}>{pending ? "Saving..." : "Assign shift"}</Button>
      </div>
    </form>
  );
}

export function RosterAssignForm({
  employees,
  shifts,
  defaultDate,
}: {
  employees: Option[];
  shifts: Option[];
  defaultDate: string;
}) {
  const { pending, error, onSubmit } = useActionForm(assignRosterDayAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-4">
      <Select name="employeeId" required defaultValue="">
        <option value="">Employee</option>
        {employees.map((employee) => (
          <option key={employee.id} value={employee.id}>{employee.label}</option>
        ))}
      </Select>
      <Input name="workDate" type="date" required defaultValue={defaultDate} />
      <Select name="shiftId" required defaultValue="">
        <option value="">Shift</option>
        {shifts.map((shift) => (
          <option key={shift.id} value={shift.id}>{shift.label}</option>
        ))}
      </Select>
      <Input name="notes" placeholder="Notes" />
      <div className="md:col-span-4 flex items-center justify-between gap-3">
        <FormError message={error} />
        <Button type="submit" loading={pending}>{pending ? "Saving..." : "Save roster day"}</Button>
      </div>
    </form>
  );
}

export function ShiftSwapForm({ employees, defaultDate }: { employees: Option[]; defaultDate: string }) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(submitShiftSwapAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>Request swap</Button>
      <Dialog open={open} title="Request a shift swap" description="Ask to exchange shifts with another employee. Attendance and approved leave stay unchanged until the swap is approved." onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Swap with" htmlFor="swap-target" required>
            <Select id="swap-target" name="targetEmployeeId" required defaultValue="">
              <option value="">Select employee</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>{employee.label}</option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your date" htmlFor="swap-requester-date" required>
              <Input id="swap-requester-date" name="requesterDate" type="date" required defaultValue={defaultDate} />
            </Field>
            <Field label="Their date" htmlFor="swap-target-date" required>
              <Input id="swap-target-date" name="targetDate" type="date" required defaultValue={defaultDate} />
            </Field>
          </div>
          <Field label="Reason" htmlFor="swap-reason" required>
            <Textarea id="swap-reason" name="reason" required />
          </Field>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={pending}>{pending ? "Saving..." : "Submit request"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function ReviewActions({
  requestId,
  action,
}: {
  requestId: string;
  action: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function review(decision: "APPROVED" | "REJECTED", form: HTMLFormElement) {
    const formData = new FormData(form);
    formData.set("requestId", requestId);
    formData.set("decision", decision);
    setError(null);
    startTransition(async () => {
      const result = await action(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to review.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => event.preventDefault()}>
      <Input name="reviewComment" placeholder="Review comment" />
      <Button
        size="sm"
        disabled={pending}
        onClick={(event) => {
          const form = event.currentTarget.form;
          if (form) {
            review("APPROVED", form);
          }
        }}
      >
        Approve
      </Button>
      <Button
        size="sm"
        variant="secondary"
        disabled={pending}
        onClick={(event) => {
          const form = event.currentTarget.form;
          if (form) {
            review("REJECTED", form);
          }
        }}
      >
        Reject
      </Button>
      <FormError message={error} />
    </form>
  );
}

export function ShiftSwapReview({ requestId }: { requestId: string }) {
  return <ReviewActions requestId={requestId} action={reviewShiftSwapAction} />;
}

export function OvertimeReview({ requestId }: { requestId: string }) {
  return <ReviewActions requestId={requestId} action={reviewOvertimeAction} />;
}

export function TimesheetReview({ requestId }: { requestId: string }) {
  return <ReviewActions requestId={requestId} action={reviewTimesheetAction} />;
}

export function OvertimeRequestForm({ defaultDate }: { defaultDate: string }) {
  const [open, setOpen] = useState(false);
  const { pending, error, onSubmit } = useActionForm(submitOvertimeAction, () => setOpen(false));
  return (
    <>
      <Button onClick={() => setOpen(true)}>Request overtime</Button>
      <Dialog open={open} title="Request overtime" description="Submit recorded overtime minutes for approval. Task time stays separate from attendance overtime." onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Work date" htmlFor="ot-date" required>
            <Input id="ot-date" name="workDate" type="date" required defaultValue={defaultDate} />
          </Field>
          <Field label="Minutes" htmlFor="ot-minutes" required>
            <Input id="ot-minutes" name="minutes" type="number" min={1} required />
          </Field>
          <Field label="Reason" htmlFor="ot-reason" required>
            <Textarea id="ot-reason" name="reason" required />
          </Field>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={pending}>{pending ? "Saving..." : "Submit"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function TimesheetSubmitForm({ periodStart, periodEnd }: { periodStart: string; periodEnd: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            const formData = new FormData();
            formData.set("periodStart", periodStart);
            formData.set("periodEnd", periodEnd);
            const result = await submitTimesheetAction(formData);
            if (!result.success) {
              setError(result.error);
              return;
            }
            setError(null);
            router.refresh();
          })
        }
      >
        {pending ? "Submitting..." : "Submit timesheet"}
      </Button>
      <FormError message={error} />
    </div>
  );
}

export function LeaveAdjustForm({
  employees,
  policies,
  year,
}: {
  employees: Option[];
  policies: Option[];
  year: number;
}) {
  const { pending, error, onSubmit } = useActionForm(adjustLeaveBalanceAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-5">
      <Select name="employeeId" required defaultValue="">
        <option value="">Employee</option>
        {employees.map((employee) => (
          <option key={employee.id} value={employee.id}>{employee.label}</option>
        ))}
      </Select>
      <Select name="leavePolicyId" required defaultValue="">
        <option value="">Policy</option>
        {policies.map((policy) => (
          <option key={policy.id} value={policy.id}>{policy.label}</option>
        ))}
      </Select>
      <Input name="periodYear" type="number" defaultValue={year} required />
      <Input name="amount" type="number" step="0.5" placeholder="Days (+/-)" required />
      <Input name="description" placeholder="Reason" required />
      <div className="md:col-span-5 flex items-center justify-between gap-3">
        <FormError message={error} />
        <Button type="submit" loading={pending}>{pending ? "Saving..." : "Adjust balance"}</Button>
      </div>
    </form>
  );
}

export function LeaveBlackoutForm({ policies }: { policies: Option[] }) {
  const { pending, error, onSubmit } = useActionForm(createLeaveBlackoutAction);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-4">
      <Select name="leavePolicyId" required defaultValue="">
        <option value="">Policy</option>
        {policies.map((policy) => (
          <option key={policy.id} value={policy.id}>{policy.label}</option>
        ))}
      </Select>
      <Input name="startDate" type="date" required />
      <Input name="endDate" type="date" required />
      <Input name="reason" placeholder="Reason" required />
      <div className="md:col-span-4 flex items-center justify-between gap-3">
        <FormError message={error} />
        <Button type="submit" loading={pending}>{pending ? "Saving..." : "Add blackout"}</Button>
      </div>
    </form>
  );
}

export function LeaveBlackoutDeleteButton({ blackoutId }: { blackoutId: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Delete"
      title="Delete this blackout period?"
      description="Employees will be able to apply for leave on these dates again."
      confirmLabel="Delete blackout"
      destructive
      onConfirm={async () => {
        await deleteLeaveBlackoutAction(blackoutId);
        router.refresh();
      }}
    />
  );
}
