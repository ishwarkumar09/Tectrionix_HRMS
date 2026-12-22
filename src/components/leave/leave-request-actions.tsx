"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cancelLeaveAction, reviewLeaveAction } from "@/actions/leave/requests";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input } from "@/components/ui/field";

export function LeaveRequestActions({
  requestId,
  canReview,
  canCancel,
}: {
  requestId: string;
  canReview: boolean;
  canCancel: boolean;
}) {
  const router = useRouter();
  const commentRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  async function review(decision: "APPROVED" | "REJECTED") {
    const formData = new FormData();
    formData.set("requestId", requestId);
    formData.set("decision", decision);
    formData.set("reviewComment", commentRef.current?.value ?? "");
    setError(null);
    const result = await reviewLeaveAction(formData);
    if (!result.success) {
      throw new Error(result.error);
    }
    router.refresh();
  }

  return (
    <div className="space-y-2">
      {canReview ? (
        <div className="space-y-2">
          <Input
            ref={commentRef}
            placeholder="Review comment"
            aria-label="Review comment"
          />
          <div className="flex flex-wrap gap-2">
            <ConfirmButton
              label="Approve"
              title="Approve this leave request?"
              description="The request will be approved and the employee's leave balance will be updated."
              confirmLabel="Approve"
              variant="primary"
              onConfirm={() => review("APPROVED")}
            />
            <ConfirmButton
              label="Reject"
              title="Reject this leave request?"
              description="The request will be rejected. The employee can submit a new request later."
              confirmLabel="Reject"
              destructive
              onConfirm={() => review("REJECTED")}
            />
          </div>
        </div>
      ) : null}
      {canCancel ? (
        <ConfirmButton
          label="Cancel request"
          title="Cancel this leave request?"
          description="The request will be withdrawn. Approved leave that has not started will restore the used balance."
          confirmLabel="Cancel request"
          destructive
          onConfirm={async () => {
            setError(null);
            const result = await cancelLeaveAction(requestId);
            if (!result.success) {
              throw new Error(result.error);
            }
            router.refresh();
          }}
        />
      ) : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
