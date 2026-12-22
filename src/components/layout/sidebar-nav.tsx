"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Briefcase,
  CalendarDays,
  ChevronDown,
  Clock3,
  FolderKanban,
  LayoutDashboard,
  Settings,
  UserRound,
  Users,
  ClipboardList,
  UserPlus,
  Wallet,
  Target,
  HeartHandshake,
  Workflow,
  Sparkles,
} from "lucide-react";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/cn";

const ICONS: Record<string, typeof LayoutDashboard> = {
  "/": LayoutDashboard,
  "/people/profile": UserRound,
  "/my-work": Briefcase,
  "/projects": FolderKanban,
  "/messages": Users,
  "/people/employees": Users,
  "/team": Users,
  "/people/organization": Users,
  "/hiring/requisitions": UserPlus,
  "/payroll/my-payslips": Wallet,
  "/talent/my-reviews": Target,
  "/experience/announcements": HeartHandshake,
  "/payroll/compensation": Wallet,
  "/people/onboarding": UserPlus,
  "/attendance/my-attendance": CalendarDays,
  "/attendance/shifts": CalendarDays,
  "/attendance/roster": CalendarDays,
  "/timesheets": Clock3,
  "/leave/my-requests": ClipboardList,
  "/time-tracking": Clock3,
  "/reports": ClipboardList,
  "/analytics": ClipboardList,
  "/assistant": Sparkles,
  "/automation/workflows": Workflow,
  "/notifications": Bell,
  "/settings": Settings,
};

type SidebarNavProps = {
  items: NavItem[];
  collapsed?: boolean;
  onNavigate?: () => void;
};

export function SidebarNav({ items, collapsed = false, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1" aria-label="Primary">
      {items.map((item) => (
        <SidebarItem
          key={`${item.href}-${item.label}`}
          item={item}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      ))}
    </nav>
  );
}

function SidebarItem({
  item,
  pathname,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const active =
    item.href === "/"
      ? pathname === "/"
      : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const childActive = item.children?.some(
    (child) => pathname === child.href || pathname.startsWith(`${child.href}/`),
  );
  const highlighted = Boolean(active || childActive);
  const [override, setOverride] = useState<boolean | null>(null);
  const [seenPath, setSeenPath] = useState(pathname);
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    setOverride(null);
  }
  const open = override ?? highlighted;
  const Icon = ICONS[item.href] ?? LayoutDashboard;

  return (
    <div className="space-y-1">
      <div
        className={cn(
          "flex items-center rounded-lg",
          highlighted
            ? "bg-primary text-primary-foreground"
            : "text-foreground hover:bg-hover",
        )}
      >
        <Link
          href={item.href}
          onClick={(event) => {
            if (item.children && !collapsed) {
              if (open) {
                event.preventDefault();
                setOverride(false);
                return;
              }
              setOverride(true);
            }
            onNavigate?.();
          }}
          title={collapsed ? item.label : undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-sm font-medium transition-colors duration-150",
            collapsed ? "justify-center px-2" : "",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {collapsed ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
        </Link>
        {item.children && !collapsed ? (
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? `Collapse ${item.label}` : `Expand ${item.label}`}
            className={cn(
              "mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
              highlighted
                ? "text-primary-foreground hover:bg-primary-foreground/10"
                : "text-muted-foreground hover:bg-background",
            )}
            onClick={() => setOverride(!open)}
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-150", open ? "rotate-180" : "")} />
          </button>
        ) : null}
      </div>
      {item.children && open && !collapsed ? (
        <div className="ml-3 space-y-1 border-l border-border pl-3">
          {item.children.map((child) => {
            const selected =
              pathname === child.href || pathname.startsWith(`${child.href}/`);
            return (
              <Link
                key={child.href}
                href={child.href}
                onClick={onNavigate}
                className={cn(
                  "block truncate rounded-lg px-3 py-1.5 text-sm transition-colors duration-150",
                  selected
                    ? "bg-hover font-medium text-foreground"
                    : "text-muted-foreground hover:bg-hover hover:text-foreground",
                )}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
