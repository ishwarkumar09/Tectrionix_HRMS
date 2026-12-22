"use client";

import { FormEvent, useState, useTransition } from "react";
import { updateOwnEmployeeProfileAction } from "@/actions/employees/employees";
import { Button } from "@/components/ui/button";
import { Field, FormError, FormSuccess, Input } from "@/components/ui/field";

export function EmployeeSelfForm({ phone }: { phone: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setMessage(null);
    setError(null);

    startTransition(async () => {
      const result = await updateOwnEmployeeProfileAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage("Profile updated.");
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <Field label="Phone" htmlFor="phone">
        <Input id="phone" name="phone" defaultValue={phone} />
      </Field>
      <FormError message={error} />
      <FormSuccess message={message} />
      <Button type="submit" loading={pending}>
        {pending ? "Saving..." : "Save profile"}
      </Button>
    </form>
  );
}
