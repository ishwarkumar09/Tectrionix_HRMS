"use client";

import { useEffect } from "react";
import { recordClientErrorAction } from "@/actions/readiness/errors";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    void recordClientErrorAction({
      digest: error.digest,
      message: error.message,
      path: window.location.pathname,
    });
  }, [error]);

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <h1 className="text-lg font-semibold">This page could not be loaded</h1>
      <p className="text-sm text-muted-foreground">
        Refresh the page or try again. If the problem continues, sign out and sign back in.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </section>
  );
}
