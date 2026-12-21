import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { listNotificationsForUser } from "@/db/queries/leave";
import { getOrganizationSettings } from "@/db/queries/organization";
import { getVisibleNavigation } from "@/lib/navigation";
import { getCurrentUser } from "@/lib/session";

async function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const [settings, notifications] = await Promise.all([
    getOrganizationSettings(),
    listNotificationsForUser(user.id, 8),
  ]);

  return (
    <AppShell
      organizationName={settings?.organizationName ?? "Tectrionix"}
      userName={user.name}
      items={getVisibleNavigation(user.permissions)}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-full flex-1 items-center justify-center text-sm text-muted">
          Checking session...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
