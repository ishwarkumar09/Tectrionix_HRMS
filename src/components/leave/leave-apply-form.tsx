"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { applyLeaveAction } from "@/actions/leave/requests";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { formatDays } from "@/lib/format";
import { calculateLeaveDuration } from "@/lib/leave-calculations";

type BalanceOption = {
  leaveTypeId: string;
  leaveTypeName: string;
  available: number;
  halfDayAllowed: boolean;
  sandwichPolicy: boolean;
  requiresAttachment: boolean;
};

export function LeaveApplyForm({
  balances,
  weekOffDays,
  holidayDates,
  timezone,
}: {
  balances: BalanceOption[];
  weekOffDays: number[];
  holidayDates: string[];
  timezone: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [leaveTypeId, setLeaveTypeId] = useState(balances[0]?.leaveTypeId ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isHalfDay, setIsHalfDay] = useState(false);
  const selected = useMemo(
    () => balances.find((item) => item.leaveTypeId === leaveTypeId),
    [balances, leaveTypeId],
  );
  const estimatedDuration = useMemo(() => {
    if (!startDate || !endDate) {
      return null;
    }
    return calculateLeaveDuration({
      startDate,
      endDate,
      isHalfDay,
      weekOffDays,
      holidayDates,
      timezone,
      sandwichPolicy: selected?.sandwichPolicy,
    });
  }, [startDate, endDate, isHalfDay, weekOffDays, holidayDates, timezone, selected?.sandwichPolicy]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    startTransition(async () => {
      const result = await applyLeaveAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setStartDate("");
      setEndDate("");
      setIsHalfDay(false);
      setOpen(false);
      router.refresh();
    });
  }

  if (balances.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No leave balances are available yet. Ask HR to configure leave policies.
      </p>
    );
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Apply for leave</Button>
      <Dialog
        open={open}
        title="Apply for leave"
        description="Submit a leave request for review. Duration is recalculated on the server."
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Leave type" htmlFor="leaveTypeId" required>
            <Select
              id="leaveTypeId"
              name="leaveTypeId"
              required
              value={leaveTypeId}
              onChange={(event) => setLeaveTypeId(event.target.value)}
            >
              {balances.map((balance) => (
                <option key={balance.leaveTypeId} value={balance.leaveTypeId}>
                  {balance.leaveTypeName} · {balance.available} available
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" htmlFor="startDate" required>
              <Input
                id="startDate"
                type="date"
                name="startDate"
                required
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </Field>
            <Field label="End date" htmlFor="endDate" required>
              <Input
                id="endDate"
                type="date"
                name="endDate"
                required
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </Field>
          </div>
          {selected?.halfDayAllowed ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="isHalfDay"
                  checked={isHalfDay}
                  onChange={(event) => setIsHalfDay(event.target.checked)}
                />
                Half day
              </label>
              <Field label="Half-day period" htmlFor="halfDayPeriod">
                <Select id="halfDayPeriod" name="halfDayPeriod" defaultValue="">
                  <option value="">None</option>
                  <option value="FIRST_HALF">First half</option>
                  <option value="SECOND_HALF">Second half</option>
                </Select>
              </Field>
            </div>
          ) : null}
          <Field label="Reason" htmlFor="reason">
            <Textarea id="reason" name="reason" />
          </Field>
          <Field
            label="Supporting attachment"
            htmlFor="leave-attachment"
            required={selected?.requiresAttachment}
            hint="PDF, JPEG, PNG, or WebP up to 10 MB."
          >
            <Input
              id="leave-attachment"
              name="attachment"
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              required={selected?.requiresAttachment}
            />
          </Field>
          <p className="text-sm text-muted-foreground">
            {estimatedDuration === null
              ? selected?.sandwichPolicy
                ? "This policy counts intervening week offs and holidays."
                : "Duration excludes week offs and mandatory holidays."
              : `Estimated duration: ${formatDays(estimatedDuration)}. The server recalculates duration on submit.`}
          </p>
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              {pending ? "Submitting..." : "Submit leave request"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
