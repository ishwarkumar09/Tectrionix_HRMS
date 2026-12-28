"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { acceptInviteAction } from "@/actions/invites/invites";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

export function InviteAcceptForm({
  token,
  email,
}: {
  token: string;
  email: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await acceptInviteAction(new FormData(event.currentTarget));
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.replace(`/login?invited=1&email=${encodeURIComponent(result.data.email)}`);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="Work email" htmlFor="invite-email">
        <Input id="invite-email" value={email} readOnly />
      </Field>
      <Field
        label="Password"
        htmlFor="invite-password"
        required
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
      >
        <PasswordInput
          id="invite-password"
          name="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </Field>
      <Field label="Confirm password" htmlFor="invite-confirm" required>
        <PasswordInput
          id="invite-confirm"
          name="confirmPassword"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          required
        />
      </Field>
      <FormError message={error} />
      <Button type="submit" loading={pending} className="w-full">
        Join the portal
      </Button>
    </form>
  );
}
