import Link from "next/link";
import { redirect } from "next/navigation";
import { InviteAcceptForm } from "@/components/auth/invite-accept-form";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getCurrentUser } from "@/lib/session";
import { getInvitePreview } from "@/services/invites";

export const instant = false;

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  const { token } = await params;
  const preview = await getInvitePreview(token);

  return (
    <main className="relative flex min-h-full flex-1 items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <p className="text-sm font-medium text-muted">Tectrionix</p>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">Join the portal</h1>
        {preview.ok ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {preview.invite.firstName} {preview.invite.lastName}, set a password to
              activate your account.
            </p>
            <div className="mt-6">
              <InviteAcceptForm token={token} email={preview.invite.email} />
            </div>
          </>
        ) : (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{preview.error}</p>
        )}
        <p className="mt-4 text-sm text-muted-foreground">
          <Link href="/login" className="font-medium text-foreground underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
