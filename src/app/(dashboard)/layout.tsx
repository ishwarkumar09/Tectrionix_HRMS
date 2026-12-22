import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getTodayAttendanceSnapshot } from "@/db/queries/attendance";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listNotificationsForUser } from "@/db/queries/notifications";
import { runNotificationReminders } from "@/services/notifications/reminders";
import { getOrganizationSettings } from "@/db/queries/organization";
import { getRunningTimeEntry } from "@/db/queries/time-tracking";
import { attendanceUiState } from "@/lib/attendance-state";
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

  const employee = await getEmployeeByUserId(user.id);
  await runNotificationReminders();
  const [settings, notifications, runningTimer, attendanceSnapshot] = await Promise.all([
    getOrganizationSettings(),
    listNotificationsForUser(user.id, 8),
    employee ? getRunningTimeEntry(employee.id) : Promise.resolve(null),
    employee && hasPermission(user, "attendance.read_self")
      ? getTodayAttendanceSnapshot(employee.id)
      : Promise.resolve(null),
  ]);

  return (
    <AppShell
      organizationName={settings?.organizationName ?? "Tectrionix"}
      userName={user.name}
      canManageSettings={hasPermission(user, "settings.manage")}
      items={getVisibleNavigation(user.permissions)}
      notifications={notifications.map((notification) => ({
        ...notification,
        message: formatDatesInText(
          notification.message,
          settings?.dateFormat ?? undefined,
        ),
      }))}
      runningTimer={
        runningTimer
          ? {
              issueKey: runningTimer.issueKey,
              issueTitle: runningTimer.issueTitle,
              projectId: runningTimer.projectId,
              issueId: runningTimer.issueId,
              startedAt: runningTimer.startedAt.toISOString(),
            }
          : null
      }
      attendanceState={
        attendanceSnapshot ? attendanceUiState(attendanceSnapshot) : null
      }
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
