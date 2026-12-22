"use client";

import { useEffect, useState } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, Search, X } from "lucide-react";
import { CommandPalette } from "@/components/layout/command-palette";
import { KeyboardShortcuts } from "@/components/layout/keyboard-shortcuts";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { IconButton } from "@/components/ui/icon-button";
import { HeaderAttendance } from "@/components/attendance/header-attendance";
import { RunningTimerIndicator } from "@/components/time-tracking/running-timer-indicator";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { AttendanceUiState } from "@/lib/attendance-state";
import type { NavItem } from "@/lib/navigation";

const SIDEBAR_KEY = "tectrionix-sidebar-collapsed";

type AppShellProps = {
  organizationName: string;
  userName: string;
  canManageSettings: boolean;
  items: NavItem[];
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    readAt: Date | null;
    href?: string;
  }>;
  runningTimer?: {
    issueKey: string;
    issueTitle: string;
    projectId: string;
    issueId: string;
    startedAt: string;
  } | null;
  attendanceState?: AttendanceUiState | null;
  children: React.ReactNode;
};

export function AppShell({
  organizationName,
  userName,
  canManageSettings,
  items,
  notifications,
  runningTimer,
  attendanceState,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    function syncCollapsed() {
      const next = window.localStorage.getItem(SIDEBAR_KEY) === "true";
      setCollapsed(next);
      if (next) {
        document.documentElement.dataset.sidebarCollapsed = "true";
      } else {
        delete document.documentElement.dataset.sidebarCollapsed;
      }
    }
    syncCollapsed();
    window.addEventListener("storage", syncCollapsed);
    window.addEventListener("tectrionix-sidebar", syncCollapsed);
    return () => {
      window.removeEventListener("storage", syncCollapsed);
      window.removeEventListener("tectrionix-sidebar", syncCollapsed);
    };
  }, []);

  function toggleCollapsed() {
    const next = !collapsed;
    window.localStorage.setItem(SIDEBAR_KEY, String(next));
    window.dispatchEvent(new Event("tectrionix-sidebar"));
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-border focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <aside
        suppressHydrationWarning
        className={`app-sidebar hidden h-full shrink-0 border-r border-border bg-header transition-[width] duration-200 lg:flex lg:flex-col ${
          collapsed ? "w-[4.5rem]" : "w-64"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-border px-3">
          {collapsed ? (
            <p className="w-full text-center text-sm font-semibold" suppressHydrationWarning>
              T
            </p>
          ) : (
            <div className="min-w-0" suppressHydrationWarning>
              <p className="truncate text-xs font-medium text-muted" suppressHydrationWarning>
                {organizationName}
              </p>
              <p className="truncate text-sm font-semibold text-foreground" suppressHydrationWarning>
                Work platform
              </p>
            </div>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          <SidebarNav items={items} collapsed={collapsed} />
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="dialog-backdrop absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="drawer-panel relative z-10 flex h-full w-72 flex-col border-r border-border bg-header">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <div>
                <p className="text-xs font-medium text-muted">{organizationName}</p>
                <p className="text-sm font-semibold text-foreground">Work platform</p>
              </div>
              <IconButton label="Close navigation" onClick={() => setMobileOpen(false)}>
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <SidebarNav items={items} onNavigate={() => setMobileOpen(false)} />
            </div>
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-header px-4 lg:px-6">
          <div className="flex items-center gap-2">
            <span className="lg:hidden">
              <IconButton
                label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="h-4 w-4" />
              </IconButton>
            </span>
            <span className="hidden lg:inline-flex">
              <IconButton
                label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={toggleCollapsed}
                suppressHydrationWarning
              >
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </IconButton>
            </span>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-semibold text-foreground">{organizationName}</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            {attendanceState ? <HeaderAttendance state={attendanceState} /> : null}
            <button
              type="button"
              aria-label="Search"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-lg border border-border bg-card text-sm text-muted-foreground hover:bg-hover sm:w-auto sm:px-3"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-border px-1.5 text-xs sm:inline">
                ⌘K
              </kbd>
            </button>
            {runningTimer ? <RunningTimerIndicator {...runningTimer} /> : null}
            <NotificationMenu items={notifications} />
            <ThemeToggle />
            <UserMenu userName={userName} canManageSettings={canManageSettings} />
          </div>
        </header>
        <main id="main-content" className="page-enter min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-6 lg:px-6">
          {children}
        </main>
      </div>

      <CommandPalette items={items} open={paletteOpen} onOpenChange={setPaletteOpen} />
      <KeyboardShortcuts onOpenSearch={() => setPaletteOpen(true)} />
    </div>
  );
}
