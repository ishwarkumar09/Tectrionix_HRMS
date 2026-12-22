"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { endBreakAction, startBreakAction } from "@/actions/attendance/breaks";
import { checkInAction, checkOutAction } from "@/actions/attendance/check";
import { Button } from "@/components/ui/button";
import { FormError, Select } from "@/components/ui/field";
import { BREAK_TYPE_LABELS, BREAK_TYPES } from "@/lib/attendance-break-policy";
import { WORK_MODES, workModeLabel } from "@/lib/workforce-constants";

export function AttendanceActions({
  state,
  compact = false,
}: {
  state: "NOT_CHECKED_IN" | "WORKING" | "ON_BREAK" | "CHECKED_OUT";
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<
    "in" | "out" | "start-break" | "end-break" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [breakType, setBreakType] = useState<(typeof BREAK_TYPES)[number]>("SHORT");
  const [workMode, setWorkMode] = useState<(typeof WORK_MODES)[number]>("OFFICE");
  const breakFieldId = compact ? "header-break-type" : "break-type";
  const workModeFieldId = compact ? "header-work-mode" : "work-mode";
  const buttonSize = compact ? "sm" : "md";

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
    <div className={compact ? "flex items-center gap-2" : "space-y-3"}>
      <div className="flex flex-wrap items-center gap-2">
        {state === "NOT_CHECKED_IN" || state === "CHECKED_OUT" ? (
          <>
            {compact ? null : (
              <div className="w-44">
                <label className="sr-only" htmlFor={workModeFieldId}>
                  Work mode
                </label>
                <Select
                  id={workModeFieldId}
                  value={workMode}
                  onChange={(event) =>
                    setWorkMode(event.target.value as (typeof WORK_MODES)[number])
                  }
                  aria-label="Work mode"
                >
                  {WORK_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {workModeLabel(mode)}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <Button
              size={buttonSize}
              className={compact ? "shrink-0 whitespace-nowrap" : undefined}
              loading={pendingAction === "in"}
              disabled={pending}
              onClick={() =>
                run("in", () => {
                  const formData = new FormData();
                  formData.set("workMode", compact ? "OFFICE" : workMode);
                  return checkInAction(formData);
                })
              }
            >
              {pendingAction === "in" ? "Checking in..." : "Check in"}
            </Button>
          </>
        ) : null}
        {state === "WORKING" ? (
          <>
            {compact ? null : (
              <>
                <label className="sr-only" htmlFor={breakFieldId}>
                  Break type
                </label>
                <div className="w-40">
                  <Select
                    id={breakFieldId}
                    value={breakType}
                    onChange={(event) =>
                      setBreakType(event.target.value as (typeof BREAK_TYPES)[number])
                    }
                    aria-label="Break type"
                  >
                    {BREAK_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {BREAK_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </Select>
                </div>
                <Button
                  size={buttonSize}
                  variant="secondary"
                  loading={pendingAction === "start-break"}
                  disabled={pending}
                  onClick={() =>
                    run("start-break", () => {
                      const formData = new FormData();
                      formData.set("breakType", breakType);
                      return startBreakAction(formData);
                    })
                  }
                >
                  {pendingAction === "start-break" ? "Starting break..." : "Start break"}
                </Button>
              </>
            )}
            <Button
              size={buttonSize}
              variant="secondary"
              className={compact ? "shrink-0 whitespace-nowrap" : undefined}
              loading={pendingAction === "out"}
              disabled={pending}
              onClick={() => run("out", () => checkOutAction())}
            >
              {pendingAction === "out" ? "Checking out..." : "Check out"}
            </Button>
          </>
        ) : null}
        {state === "ON_BREAK" ? (
          <Button
            size={buttonSize}
            className={compact ? "shrink-0 whitespace-nowrap" : undefined}
            loading={pendingAction === "end-break"}
            disabled={pending}
            onClick={() => run("end-break", () => endBreakAction())}
          >
            {pendingAction === "end-break" ? "Ending break..." : "End break"}
          </Button>
        ) : null}
      </div>
      {state === "ON_BREAK" && !compact ? (
        <p className="text-sm text-muted-foreground">
          End the open break before checking out.
        </p>
      ) : null}
      {compact && error ? (
        <p className="max-w-40 truncate text-xs text-danger" role="alert" title={error}>
          {error}
        </p>
      ) : (
        <FormError message={error} />
      )}
    </div>
  );
}
