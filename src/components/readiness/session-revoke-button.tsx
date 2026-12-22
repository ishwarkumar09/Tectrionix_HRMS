"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { revokeSessionAction } from "@/actions/readiness/sessions";
import { Button } from "@/components/ui/button";

export function SessionRevokeButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const formData = new FormData();
            formData.set("sessionId", sessionId);
            const result = await revokeSessionAction(formData);
            if (!result.success) {
              setError(result.error);
              return;
            }
            router.refresh();
          })
        }
      >
        {pending ? "Revoking..." : "Revoke"}
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
