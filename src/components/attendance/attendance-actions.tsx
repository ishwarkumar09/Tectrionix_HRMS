"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { endBreakAction, startBreakAction } from "@/actions/attendance/breaks";
import { checkInAction, checkOutAction } from "@/actions/attendance/check";
import { BREAK_TYPE_LABELS, BREAK_TYPES } from "@/lib/attendance-break-policy";

export function AttendanceActions({
  state,
}: {
  state: "NOT_CHECKED_IN" | "WORKING" | "ON_BREAK" | "CHECKED_OUT";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<
    "in" | "out" | "start-break" | "end-break" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [breakType, setBreakType] = useState<(typeof BREAK_TYPES)[number]>("SHORT");

  function run(
    actionName: "in" | "out" | "start-break" | "end-break",
    action: () => Promise<{ success: boolean; error?: string }>,
  ) {
    setError(null);
    setPendingAction(actionName);
    startTransition(async () => {
      const result = await action();
      setPendingAction(null);
      if (!result.success) {
        setError(result.error ?? "Unable to update attendance.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {state === "NOT_CHECKED_IN" || state === "CHECKED_OUT" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run("in", () => checkInAction())}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {pendingAction === "in" ? "Checking in..." : "Check in"}
          </button>
        ) : null}
        {state === "WORKING" ? (
          <>
            <select
              value={breakType}
              onChange={(event) =>
                setBreakType(event.target.value as (typeof BREAK_TYPES)[number])
              }
              className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
              aria-label="Break type"
            >
              {BREAK_TYPES.map((type) => (
                <option key={type} value={type}>
                  {BREAK_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run("start-break", () => {
                  const formData = new FormData();
                  formData.set("breakType", breakType);
                  return startBreakAction(formData);
                })
              }
              className="rounded-lg border border-border px-4 py-2 text-sm disabled:opacity-60"
            >
              {pendingAction === "start-break" ? "Starting break..." : "Start break"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => run("out", () => checkOutAction())}
              className="rounded-lg border border-border px-4 py-2 text-sm disabled:opacity-60"
            >
              {pendingAction === "out" ? "Checking out..." : "Check out"}
            </button>
          </>
        ) : null}
        {state === "ON_BREAK" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run("end-break", () => endBreakAction())}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {pendingAction === "end-break" ? "Ending break..." : "End break"}
          </button>
        ) : null}
      </div>
      {state === "ON_BREAK" ? (
        <p className="text-sm text-muted-foreground">
          End the open break before checking out.
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
