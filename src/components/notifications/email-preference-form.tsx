"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateEmailPreferenceAction } from "@/actions/notifications/notifications";
import { Button } from "@/components/ui/button";

export function EmailPreferenceForm({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Email notifications</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Get an email when someone updates a ticket you follow or changes its stage.
      </p>
      <p className="mt-2 text-sm">
        Email alerts are currently {enabled ? "on" : "off"} for your account.
      </p>
      <div className="mt-4">
        <Button
          variant="secondary"
          loading={pending}
          onClick={() => {
            startTransition(async () => {
              await updateEmailPreferenceAction(!enabled);
              router.refresh();
            });
          }}
        >
          {enabled ? "Turn email off" : "Turn email on"}
        </Button>
      </div>
    </article>
  );
}
