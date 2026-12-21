"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateEmployeeRolesAction } from "@/actions/users/roles";

type RoleAssignmentFormProps = {
  employeeId: string;
  assigned: string[];
  roles: { key: string; name: string }[];
};

export function RoleAssignmentForm({
  employeeId,
  assigned,
  roles,
}: RoleAssignmentFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const result = await updateEmployeeRolesAction(formData);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setMessage("Roles updated.");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <input type="hidden" name="employeeId" value={employeeId} />
      <h2 className="text-sm font-medium">Roles</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {roles.map((role) => (
          <label key={role.key} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="roles"
              value={role.key}
              defaultChecked={assigned.includes(role.key)}
            />
            {role.name}
          </label>
        ))}
      </div>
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
        {pending ? "Saving..." : "Save roles"}
      </button>
    </form>
  );
}
