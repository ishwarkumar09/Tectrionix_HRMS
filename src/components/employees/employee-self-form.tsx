"use client";

import { FormEvent, useState, useTransition } from "react";
import { updateOwnEmployeeProfileAction } from "@/actions/employees/employees";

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
      <label className="block space-y-2 text-sm font-medium">
        Phone
        <input
          name="phone"
          defaultValue={phone}
          className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm outline-none ring-foreground focus:ring-2"
        />
      </label>
      {error ? (
        <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-lg border border-border px-3 py-2 text-sm">{message}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
      >
        {pending ? "Saving..." : "Save profile"}
      </button>
    </form>
  );
}
