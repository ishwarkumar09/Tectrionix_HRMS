"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setEmployeeStatusAction } from "@/actions/employees/employees";
import type { EmploymentStatus } from "@/lib/hrms-constants";

export function EmployeeStatusActions({
  employeeId,
  status,
}: {
  employeeId: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const inactive = status === "INACTIVE" || status === "TERMINATED";

  function update(next: EmploymentStatus) {
    setError(null);
    startTransition(async () => {
      const result = await setEmployeeStatusAction(employeeId, next);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {inactive ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => update("ACTIVE")}
            className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            Activate
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => update("INACTIVE")}
              className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-60"
            >
              Deactivate
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => update("TERMINATED")}
              className="rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-60"
            >
              Mark terminated
            </button>
          </>
        )}
      </div>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
