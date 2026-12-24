"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkInAction, checkOutAction } from "@/actions/attendance/attendance";
import { Button } from "@/components/ui/button";

export function AttendanceControls({
  checkedIn,
  compact = false,
}: {
  checkedIn: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: "in" | "out") {
    setError(null);
    startTransition(async () => {
      const result = action === "in" ? await checkInAction() : await checkOutAction();
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className={compact ? "flex items-center gap-2" : "space-y-2"}>
      {checkedIn ? (
        <Button
          variant="secondary"
          size={compact ? "sm" : "md"}
          loading={pending}
          onClick={() => run("out")}
        >
          Check out
        </Button>
      ) : (
        <Button size={compact ? "sm" : "md"} loading={pending} onClick={() => run("in")}>
          Check in
        </Button>
      )}
      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}
