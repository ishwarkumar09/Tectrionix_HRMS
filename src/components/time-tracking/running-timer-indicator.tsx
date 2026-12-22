"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { stopTimerAction } from "@/actions/time-tracking/time-tracking";
import { formatElapsed } from "@/lib/time-tracking";

export function RunningTimerIndicator({
  issueKey,
  issueTitle,
  projectId,
  issueId,
  startedAt,
}: {
  issueKey: string;
  issueTitle: string;
  projectId: string;
  issueId: string;
  startedAt: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-sm">
      <Link href={`/projects/${projectId}?issue=${issueId}`} className="max-w-40 truncate underline">
        {issueKey}
      </Link>
      <span className="font-medium tabular-nums">{formatElapsed(new Date(startedAt), new Date(now))}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await stopTimerAction();
            if (!result.success) {
              setError(result.error);
              return;
            }
            router.refresh();
          });
        }}
        className="rounded-md border border-border px-2 py-0.5 text-xs"
      >
        Stop
      </button>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
      <span className="sr-only">{issueTitle}</span>
    </div>
  );
}
