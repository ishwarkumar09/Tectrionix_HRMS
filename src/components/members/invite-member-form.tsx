"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { inviteMemberAction } from "@/actions/invites/invites";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, FormSuccess, Input } from "@/components/ui/field";
import { FormDialogActions } from "@/components/ui/form-dialog";

export function InviteMemberForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<string | null>(null);

  function close() {
    if (pending) {
      return;
    }
    setOpen(false);
    setError(null);
    setInviteUrl(null);
    setEmailStatus(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    setInviteUrl(null);
    startTransition(async () => {
      const result = await inviteMemberAction(new FormData(form));
      if (!result.success) {
        setError(result.error);
        return;
      }
      setInviteUrl(result.data.inviteUrl);
      setEmailStatus(result.data.emailStatus);
      form.reset();
      router.refresh();
    });
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Invite member</Button>
      <Dialog
        open={open}
        title="Invite member"
        description="Send a portal invite so they can set a password and join."
        onClose={close}
      >
        {inviteUrl ? (
          <div className="space-y-4">
            <FormSuccess
              message={
                emailStatus === "SENT"
                  ? "Invite email sent."
                  : "Invite saved. Copy the link and share it with the member."
              }
            />
            <Field label="Invite link" htmlFor="invite-url">
              <Input id="invite-url" readOnly value={inviteUrl} />
            </Field>
            <div className="flex justify-end">
              <Button onClick={close}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="First name" htmlFor="invite-firstName" required>
              <Input id="invite-firstName" name="firstName" required />
            </Field>
            <Field label="Last name" htmlFor="invite-lastName" required>
              <Input id="invite-lastName" name="lastName" required />
            </Field>
            <Field label="Work email" htmlFor="invite-email" required>
              <Input id="invite-email" name="email" type="email" required />
            </Field>
            <FormError message={error} />
            <FormDialogActions pending={pending} onCancel={close} submitLabel="Send invite" />
          </form>
        )}
      </Dialog>
    </>
  );
}
