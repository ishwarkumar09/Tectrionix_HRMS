"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setEmployeeStatusAction } from "@/actions/employees/employees";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { FormError } from "@/components/ui/field";
import {
  isInactiveEmploymentStatus,
  type EmploymentStatus,
} from "@/lib/hrms-constants";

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
  const inactive = isInactiveEmploymentStatus(status);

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
          <Button loading={pending} onClick={() => update("ACTIVE")}>
            Activate
          </Button>
        ) : (
          <>
            <ConfirmButton
              label="Deactivate"
              title="Deactivate this employee?"
              description="The employee cannot sign in. Historical attendance, leave, and project records are retained."
              confirmLabel="Deactivate"
              destructive
              disabled={pending}
              onConfirm={() => update("INACTIVE")}
            />
            <ConfirmButton
              label="Mark resigned"
              title="Mark this employee resigned?"
              description="The employee cannot sign in. Historical records are retained."
              confirmLabel="Mark resigned"
              destructive
              disabled={pending}
              onConfirm={() => update("RESIGNED")}
            />
            <ConfirmButton
              label="Mark terminated"
              title="Mark this employee terminated?"
              description="The employee cannot sign in. Historical records are retained."
              confirmLabel="Mark terminated"
              destructive
              disabled={pending}
              onConfirm={() => update("TERMINATED")}
            />
          </>
        )}
      </div>
      <FormError message={error} />
    </div>
  );
}
