"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateMemberAction } from "@/actions/employees/members";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { FormDialog, FormDialogActions } from "@/components/ui/form-dialog";

type Option = { id: string; label: string };

export function MemberEditForm({
  employeeId,
  firstName,
  lastName,
  workEmail,
  managerId,
  people,
}: {
  employeeId: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  managerId: string | null;
  people: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updateMemberAction(employeeId, new FormData(event.currentTarget));
      if (!result.success) {
        setError(result.error);
        return;
      }
      close();
      router.refresh();
    });
  }

  return (
    <FormDialog
      triggerLabel="Edit"
      title="Edit member"
      description="Update this person's name, email, and reporting line."
      triggerVariant="secondary"
      triggerSize="sm"
    >
      {(close) => (
        <form onSubmit={(event) => onSubmit(event, close)} className="space-y-4">
          <Field label="First name" htmlFor={`edit-first-${employeeId}`} required>
            <Input
              id={`edit-first-${employeeId}`}
              name="firstName"
              defaultValue={firstName}
              required
            />
          </Field>
          <Field label="Last name" htmlFor={`edit-last-${employeeId}`} required>
            <Input
              id={`edit-last-${employeeId}`}
              name="lastName"
              defaultValue={lastName}
              required
            />
          </Field>
          <Field label="Work email" htmlFor={`edit-email-${employeeId}`} required>
            <Input
              id={`edit-email-${employeeId}`}
              name="workEmail"
              type="email"
              defaultValue={workEmail}
              required
            />
          </Field>
          <Field label="Reports to" htmlFor={`edit-manager-${employeeId}`}>
            <Select
              id={`edit-manager-${employeeId}`}
              name="managerId"
              defaultValue={managerId ?? ""}
            >
              <option value="">No manager</option>
              {people
                .filter((person) => person.id !== employeeId)
                .map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.label}
                  </option>
                ))}
            </Select>
          </Field>
          <FormError message={error} />
          <FormDialogActions pending={pending} onCancel={close} submitLabel="Save member" />
        </form>
      )}
    </FormDialog>
  );
}
