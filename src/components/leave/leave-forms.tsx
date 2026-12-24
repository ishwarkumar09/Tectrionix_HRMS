"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addHolidayAction,
  applyLeaveAction,
  approveLeaveAction,
  cancelLeaveAction,
  rejectLeaveAction,
} from "@/actions/leave/leave";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { FormDialog, FormDialogActions } from "@/components/ui/form-dialog";
import { formatLeaveDays, leaveDuration } from "@/lib/leave";

type LeaveTypeOption = {
  id: string;
  name: string;
  available: number;
  pending: number;
  halfDayAllowed: boolean;
  requiresReason: boolean;
};

export function LeaveApplyForm({
  types,
  holidays,
}: {
  types: LeaveTypeOption[];
  holidays: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [leaveTypeId, setLeaveTypeId] = useState(types[0]?.id ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isHalfDay, setIsHalfDay] = useState(false);

  const selected = types.find((type) => type.id === leaveTypeId) ?? types[0];
  const duration = useMemo(() => {
    if (!startDate || !endDate) {
      return 0;
    }
    return leaveDuration({
      startDate,
      endDate: isHalfDay ? startDate : endDate,
      isHalfDay,
      holidays,
    });
  }, [startDate, endDate, isHalfDay, holidays]);
  const remaining = selected ? selected.available - selected.pending : 0;

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await applyLeaveAction(new FormData(form));
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setStartDate("");
      setEndDate("");
      setIsHalfDay(false);
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Apply for leave"
      title="Apply for leave"
      description="Weekends and holidays are excluded from the duration."
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <Field label="Leave type" htmlFor="leave-type" required>
            <Select
              id="leave-type"
              name="leaveTypeId"
              required
              value={leaveTypeId}
              onChange={(event) => {
                setLeaveTypeId(event.target.value);
                setIsHalfDay(false);
              }}
            >
              {types.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name} · {formatLeaveDays(type.available - type.pending)} left
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" htmlFor="leave-start" required>
              <Input
                id="leave-start"
                name="startDate"
                type="date"
                required
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  if (!endDate || isHalfDay) {
                    setEndDate(event.target.value);
                  }
                }}
              />
            </Field>
            <Field label="End date" htmlFor="leave-end" required>
              <Input
                id="leave-end"
                name="endDate"
                type="date"
                required
                value={isHalfDay ? startDate : endDate}
                disabled={isHalfDay}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </Field>
          </div>
          {isHalfDay ? <input type="hidden" name="endDate" value={startDate} /> : null}
          {selected?.halfDayAllowed ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="isHalfDay"
                checked={isHalfDay}
                onChange={(event) => {
                  setIsHalfDay(event.target.checked);
                  if (event.target.checked && startDate) {
                    setEndDate(startDate);
                  }
                }}
              />
              Half day
            </label>
          ) : null}
          {isHalfDay ? (
            <Field label="Half-day period" htmlFor="leave-half-period">
              <Select id="leave-half-period" name="halfDayPeriod" defaultValue="MORNING">
                <option value="MORNING">Morning</option>
                <option value="AFTERNOON">Afternoon</option>
              </Select>
            </Field>
          ) : null}
          <Field
            label="Reason"
            htmlFor="leave-reason"
            required={selected?.requiresReason ?? true}
          >
            <Textarea id="leave-reason" name="reason" required={selected?.requiresReason ?? true} />
          </Field>
          <p className="text-sm text-muted-foreground">
            Estimated duration: {formatLeaveDays(duration)}. Remaining after pending requests:{" "}
            {formatLeaveDays(remaining)}.
          </p>
          <FormError message={error} />
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Submit request" />
        </form>
      )}
    </FormDialog>
  );
}

export function HolidayCreateForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    startTransition(async () => {
      const result = await addHolidayAction(new FormData(form));
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Add holiday"
      title="Add holiday"
      description="Holidays are excluded from leave duration."
      triggerVariant="secondary"
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <Field label="Holiday name" htmlFor="holiday-name" required>
            <Input id="holiday-name" name="name" required />
          </Field>
          <Field label="Date" htmlFor="holiday-date" required>
            <Input id="holiday-date" name="holidayDate" type="date" required />
          </Field>
          <FormError message={error} />
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Add holiday" />
        </form>
      )}
    </FormDialog>
  );
}

export function LeaveCancelButton({ requestId }: { requestId: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label="Cancel"
      title="Cancel leave request"
      description="This pending request will be cancelled and will not use leave balance."
      confirmLabel="Cancel request"
      destructive
      onConfirm={async () => {
        const result = await cancelLeaveAction(requestId);
        if (!result.success) {
          throw new Error(result.error);
        }
        router.refresh();
      }}
    />
  );
}

export function LeaveReviewButtons({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [comment, setComment] = useState("");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        aria-label="Review comment"
        placeholder="Optional comment"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        className="h-8 w-40"
      />
      <ConfirmButton
        label="Approve"
        title="Approve leave"
        description="The leave balance will be deducted once this request is approved."
        confirmLabel="Approve"
        variant="primary"
        onConfirm={async () => {
          const result = await approveLeaveAction(requestId, comment);
          if (!result.success) {
            throw new Error(result.error);
          }
          router.refresh();
        }}
      />
      <ConfirmButton
        label="Reject"
        title="Reject leave"
        description="The employee will be notified. Leave balance stays unchanged."
        confirmLabel="Reject"
        destructive
        onConfirm={async () => {
          const result = await rejectLeaveAction(requestId, comment);
          if (!result.success) {
            throw new Error(result.error);
          }
          router.refresh();
        }}
      />
    </div>
  );
}
