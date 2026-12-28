"use client";

import { useRouter } from "next/navigation";
import {
  deleteMemberAction,
  setMemberStatusAction,
} from "@/actions/employees/members";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { isInactiveEmploymentStatus } from "@/lib/hrms-constants";

export function MemberActions({
  employeeId,
  name,
  employmentStatus,
  isSelf,
}: {
  employeeId: string;
  name: string;
  employmentStatus: string;
  isSelf: boolean;
}) {
  const router = useRouter();
  const inactive = isInactiveEmploymentStatus(employmentStatus);

  if (isSelf) {
    return <span className="text-xs text-muted-foreground">You</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {inactive ? (
        <ConfirmButton
          label="Activate"
          title={`Activate ${name}?`}
          description="They will be able to sign in and appear as an active member again."
          confirmLabel="Activate member"
          onConfirm={async () => {
            const result = await setMemberStatusAction(employeeId, "ACTIVE");
            if (!result.success) {
              throw new Error(result.error);
            }
            router.refresh();
          }}
        />
      ) : (
        <ConfirmButton
          label="Deactivate"
          title={`Deactivate ${name}?`}
          description="They will be signed out and blocked from signing in. You can activate them later."
          confirmLabel="Deactivate member"
          destructive
          onConfirm={async () => {
            const result = await setMemberStatusAction(employeeId, "INACTIVE");
            if (!result.success) {
              throw new Error(result.error);
            }
            router.refresh();
          }}
        />
      )}
      <ConfirmButton
        label="Delete"
        title={`Delete ${name}?`}
        description="This permanently removes the account. Their issues and comments stay in the workspace under your name. This cannot be undone."
        confirmLabel="Delete member"
        destructive
        onConfirm={async () => {
          const result = await deleteMemberAction(employeeId);
          if (!result.success) {
            throw new Error(result.error);
          }
          router.refresh();
        }}
      />
    </div>
  );
}
