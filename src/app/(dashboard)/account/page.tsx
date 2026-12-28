import { Suspense } from "react";
import Link from "next/link";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { PageSkeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function AccountContent() {
  const access = await requirePageAccess();

  return (
    <section className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage your account and change your password."
        actions={
          hasPermission(access.user, "settings.manage") ? (
            <Link href="/settings" className="text-sm underline">
              Organization settings
            </Link>
          ) : null
        }
      />
      <article className="max-w-2xl space-y-3 rounded-2xl border border-border bg-card p-5 text-sm">
        <p>
          <span className="text-muted-foreground">Name:</span> {access.user.name}
        </p>
        <p>
          <span className="text-muted-foreground">Work email:</span> {access.user.email}
        </p>
      </article>
      <article className="max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-5">
        <div>
          <h2 className="text-base font-semibold text-foreground">Change password</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter your current password, then choose a new one.
          </p>
        </div>
        <ChangePasswordForm />
      </article>
    </section>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AccountContent />
    </Suspense>
  );
}
