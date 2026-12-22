"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  cancelCorrectionAction,
  reviewCorrectionAction,
} from "@/actions/attendance/corrections";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, FormError, Input } from "@/components/ui/field";

export function CorrectionReviewActions({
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
    const result = await reviewCorrectionAction(formData);
    if (!result.success) {
      throw new Error(result.error);
    }
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {canReview ? (
        <div className="space-y-3">
          <Field label="Review comment" htmlFor={`review-comment-${requestId}`}>
            <Input
              ref={commentRef}
              id={`review-comment-${requestId}`}
              name="reviewComment"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <ConfirmButton
              label="Approve"
              title="Approve this correction request?"
              description="The attendance record for this work date will be updated with the requested times."
              confirmLabel="Approve"
              variant="primary"
              onConfirm={() => review("APPROVED")}
            />
            <ConfirmButton
              label="Reject"
              title="Reject this correction request?"
              description="The attendance record will stay unchanged."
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
          title="Cancel this correction request?"
          description="The request will be withdrawn and will no longer be reviewed."
          confirmLabel="Cancel request"
          destructive
          onConfirm={async () => {
            setError(null);
            const result = await cancelCorrectionAction(requestId);
            if (!result.success) {
              throw new Error(result.error);
            }
            router.refresh();
          }}
        />
      ) : null}
      <FormError message={error} />
    </div>
  );
}
