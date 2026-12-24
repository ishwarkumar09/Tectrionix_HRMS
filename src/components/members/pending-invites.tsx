"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { resendInviteAction, revokeInviteAction } from "@/actions/invites/invites";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { FormError, FormSuccess, Input } from "@/components/ui/field";

type InviteRow = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  expiresAt: Date;
  lastSentAt: Date;
};

export function PendingInvites({ invites }: { invites: InviteRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  if (invites.length === 0) {
    return null;
  }

  return (
    <article className="space-y-3">
      <h2 className="text-sm font-medium text-muted">Pending invites</h2>
      <FormError message={error} />
      {inviteUrl ? (
        <div className="space-y-2">
          <FormSuccess message="Invite link ready. Share it if email was not sent." />
          <Input readOnly value={inviteUrl} />
        </div>
      ) : null}
      <ul className="space-y-2">
        {invites.map((invite) => (
          <li
            key={invite.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3"
          >
            <div>
              <p className="font-medium">
                {invite.firstName} {invite.lastName}
              </p>
              <p className="text-sm text-muted-foreground">{invite.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pending}
                onClick={() => {
                  setError(null);
                  startTransition(async () => {
                    const result = await resendInviteAction(invite.id);
                    if (!result.success) {
                      setError(result.error);
                      return;
                    }
                    setInviteUrl(result.data.inviteUrl);
                    router.refresh();
                  });
                }}
              >
                Resend
              </Button>
              <ConfirmButton
                label="Revoke"
                title="Revoke this invite?"
                description="The invite link will stop working."
                confirmLabel="Revoke invite"
                destructive
                onConfirm={async () => {
                  const result = await revokeInviteAction(invite.id);
                  if (!result.success) {
                    throw new Error(result.error);
                  }
                  router.refresh();
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </article>
  );
}
