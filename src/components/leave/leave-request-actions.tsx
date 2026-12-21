"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelLeaveAction, reviewLeaveAction } from "@/actions/leave/requests";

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
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function review(decision: "APPROVED" | "REJECTED") {
    const formData = new FormData();
    formData.set("requestId", requestId);
    formData.set("decision", decision);
    formData.set("reviewComment", commentRef.current?.value ?? "");
    setError(null);
    startTransition(async () => {
      const result = await reviewLeaveAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {canReview ? (
        <div className="space-y-2">
          <input
            ref={commentRef}
            placeholder="Review comment"
            className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => review("APPROVED")}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-60"
            >
              Approve
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => review("REJECTED")}
              className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-60"
            >
              Reject
            </button>
          </div>
        </div>
      ) : null}
      {canCancel ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              const result = await cancelLeaveAction(requestId);
              if (!result.success) {
                setError(result.error);
                return;
              }
              router.refresh();
            });
          }}
          className="rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-60"
        >
          Cancel request
        </button>
      ) : null}
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
