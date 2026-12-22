"use client";

import { useEffect } from "react";
import { recordClientErrorAction } from "@/actions/readiness/errors";
import { Button } from "@/components/ui/button";

export default function AppError({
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
    <main className="flex min-h-full flex-1 items-center justify-center p-6">
      <section className="max-w-md space-y-4 rounded-2xl border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">
          Try again. If you were signing in, return to the login page and retry.
        </p>
        <Button onClick={() => retry()}>Try again</Button>
      </section>
    </main>
  );
}
