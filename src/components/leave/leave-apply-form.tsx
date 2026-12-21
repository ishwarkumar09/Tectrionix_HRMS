"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { applyLeaveAction } from "@/actions/leave/requests";
import { calculateLeaveDuration } from "@/lib/leave-calculations";

const fieldClass =
  "w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2";

type BalanceOption = {
  leaveTypeId: string;
  leaveTypeName: string;
  available: number;
  halfDayAllowed: boolean;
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
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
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
    });
  }, [startDate, endDate, isHalfDay, weekOffDays, holidayDates, timezone]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    setMessage(null);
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
      setMessage(`Leave request submitted for ${result.data.duration} day(s).`);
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
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Apply for leave</h2>
      <label className="block text-sm">
        Leave type
        <select
          name="leaveTypeId"
          required
          value={leaveTypeId}
          onChange={(event) => setLeaveTypeId(event.target.value)}
          className={`${fieldClass} mt-1`}
        >
          {balances.map((balance) => (
            <option key={balance.leaveTypeId} value={balance.leaveTypeId}>
              {balance.leaveTypeName} · {balance.available} available
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Start date
          <input
            type="date"
            name="startDate"
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="block text-sm">
          End date
          <input
            type="date"
            name="endDate"
            required
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className={`${fieldClass} mt-1`}
          />
        </label>
      </div>
      {selected?.halfDayAllowed ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isHalfDay"
              checked={isHalfDay}
              onChange={(event) => setIsHalfDay(event.target.checked)}
            />
            Half day
          </label>
          <label className="block text-sm">
            Half-day period
            <select name="halfDayPeriod" className={`${fieldClass} mt-1`} defaultValue="">
              <option value="">None</option>
              <option value="FIRST_HALF">First half</option>
              <option value="SECOND_HALF">Second half</option>
            </select>
          </label>
        </div>
      ) : null}
      <label className="block text-sm">
        Reason
        <textarea name="reason" className={`${fieldClass} mt-1`} />
      </label>
      <p className="text-sm text-muted-foreground">
        {estimatedDuration === null
          ? "Duration excludes week offs and mandatory holidays."
          : `Estimated duration: ${estimatedDuration} day(s). The server recalculates duration on submit.`}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Submitting..." : "Submit leave request"}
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
