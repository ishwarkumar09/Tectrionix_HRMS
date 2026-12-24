import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { listNotificationsForUser } from "@/db/queries/notifications";
import { getOrganizationSettings } from "@/db/queries/organization";
import { getAttendanceSnapshot } from "@/services/attendance";
import { formatDatesInText } from "@/lib/format";
import { getVisibleNavigation } from "@/lib/navigation";
import { hasPermission } from "@/lib/permission-check";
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

  const [settings, notifications, attendance] = await Promise.all([
    getOrganizationSettings(),
    listNotificationsForUser(user.id, 8),
    getAttendanceSnapshot(user.id),
  ]);

  return (
    <AppShell
      organizationName={settings?.organizationName ?? "Tectrionix"}
      userName={user.name}
      canManageSettings={hasPermission(user, "settings.manage")}
      attendanceCheckedIn={attendance ? attendance.checkedIn : null}
      items={getVisibleNavigation(user.permissions)}
      notifications={notifications.map((notification) => ({
        ...notification,
        message: formatDatesInText(
          notification.message,
          settings?.dateFormat ?? undefined,
        ),
      }))}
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
