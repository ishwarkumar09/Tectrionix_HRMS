"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { reviewProfileCorrectionAction } from "@/actions/employees/profile";
import { Button } from "@/components/ui/button";
import { FormError, Input } from "@/components/ui/field";

export function CorrectionReviewActions({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  function review(decision: "APPROVED" | "REJECTED") {
    setError(null);
    startTransition(async () => {
      const result = await reviewProfileCorrectionAction(requestId, decision, comment);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <Input
        aria-label="Review comment"
        placeholder="Review comment"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
      />
      <div className="flex gap-2">
        <Button loading={pending} onClick={() => review("APPROVED")}>
          Approve
        </Button>
        <Button variant="secondary" loading={pending} onClick={() => review("REJECTED")}>
          Reject
        </Button>
      </div>
      <FormError message={error} />
    </div>
  );
}
