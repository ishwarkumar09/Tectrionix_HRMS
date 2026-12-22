"use client";

import { useTransition } from "react";
import { signOutAction } from "@/actions/auth/session";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() => startTransition(() => signOutAction())}
    >
      {pending ? "Signing out..." : "Sign out"}
    </Button>
  );
}
