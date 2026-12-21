"use client";

import { useState } from "react";
import { Menu, Search } from "lucide-react";
import { LogoutButton } from "@/components/auth/logout-button";
import { CommandPalette } from "@/components/layout/command-palette";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import type { NavItem } from "@/lib/navigation";

type AppShellProps = {
  organizationName: string;
  userName: string;
  items: NavItem[];
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    readAt: Date | null;
  }>;
  children: React.ReactNode;
};

export function AppShell({
  organizationName,
  userName,
  items,
  notifications,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <div className="flex min-h-full flex-1 bg-background">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-header lg:flex lg:flex-col">
        <div className="border-b border-border px-4 py-4">
          <p className="text-sm font-medium text-muted">{organizationName}</p>
          <p className="text-base font-semibold text-foreground">Work platform</p>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <SidebarNav items={items} />
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 flex-col border-r border-border bg-header">
            <div className="border-b border-border px-4 py-4">
              <p className="text-sm font-medium text-muted">{organizationName}</p>
              <p className="text-base font-semibold text-foreground">
                Work platform
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <SidebarNav items={items} onNavigate={() => setMobileOpen(false)} />
            </div>
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-border bg-header">
          <div className="flex items-center justify-between gap-3 px-4 py-3 lg:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border lg:hidden"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <p className="text-sm font-medium text-muted">{organizationName}</p>
                <p className="text-sm font-semibold text-foreground">{userName}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground hover:bg-background"
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden rounded border border-border px-1.5 text-xs sm:inline">
                  Ctrl K
                </kbd>
              </button>
              <NotificationMenu items={notifications} />
              <ThemeToggle />
              <LogoutButton />
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 lg:px-6">{children}</main>
      </div>

      <CommandPalette
        items={items}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
      />
    </div>
  );
}
