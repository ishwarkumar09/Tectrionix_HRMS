"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createMemberAction } from "@/actions/employees/employees";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, FormSuccess, Input } from "@/components/ui/field";
import { FormDialogActions } from "@/components/ui/form-dialog";

export function MemberCreateForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState<string | null>(null);

  function close() {
    if (pending) {
      return;
    }
    setOpen(false);
    setError(null);
    setPassword(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    setPassword(null);
    startTransition(async () => {
      const result = await createMemberAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setPassword(result.data.temporaryPassword);
      form.reset();
      router.refresh();
    });
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Add member</Button>
      <Dialog
        open={open}
        title="Add member"
        description="Create a person who can be added to projects and assigned issues."
        onClose={close}
      >
        {password ? (
          <div className="space-y-4">
            <FormSuccess message={`Temporary password: ${password}`} />
            <div className="flex justify-end">
              <Button onClick={close}>Done</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="First name" htmlFor="firstName" required>
              <Input id="firstName" name="firstName" required />
            </Field>
            <Field label="Last name" htmlFor="lastName" required>
              <Input id="lastName" name="lastName" required />
            </Field>
            <Field label="Work email" htmlFor="workEmail" required>
              <Input id="workEmail" name="workEmail" type="email" required />
            </Field>
            <FormError message={error} />
            <FormDialogActions pending={pending} onCancel={close} submitLabel="Create member" />
          </form>
        )}
      </Dialog>
    </>
  );
}
