"use client";

import { FormEvent, useState, useTransition } from "react";
import { changePasswordAction } from "@/actions/auth/password";
import { Button } from "@/components/ui/button";
import { Field, FormError, FormSuccess } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

export function ChangePasswordForm() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await changePasswordAction(new FormData(form));
      if (!result.success) {
        setError(result.error);
        return;
      }
      form.reset();
      setSuccess("Password updated. Other sessions were signed out.");
    });
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-4">
      <Field label="Current password" htmlFor="currentPassword" required>
        <PasswordInput
          id="currentPassword"
          name="currentPassword"
          autoComplete="current-password"
          required
        />
      </Field>
      <Field
        label="New password"
        htmlFor="newPassword"
        required
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
      >
        <PasswordInput
          id="newPassword"
          name="newPassword"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" required>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </Field>
      <FormError message={error} />
      <FormSuccess message={success} />
      <Button type="submit" loading={pending}>
        {pending ? "Updating..." : "Change password"}
      </Button>
    </form>
  );
}
