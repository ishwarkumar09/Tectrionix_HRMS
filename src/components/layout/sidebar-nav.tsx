"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/navigation";

type SidebarNavProps = {
  items: NavItem[];
  onNavigate?: () => void;
};

export function SidebarNav({ items, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {items.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <div key={`${item.href}-${item.label}`} className="space-y-1">
            <Link
              href={item.href}
              onClick={onNavigate}
              className={`block rounded-lg px-3 py-2 text-sm font-medium ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-background"
              }`}
            >
              {item.label}
            </Link>
            {item.children ? (
              <div className="ml-3 space-y-1 border-l border-border pl-3">
                {item.children.map((child) => {
                  const childActive =
                    pathname === child.href ||
                    pathname.startsWith(`${child.href}/`);

                  return (
                    <Link
                      key={child.href}
                      href={child.href}
                      onClick={onNavigate}
                      className={`block rounded-lg px-3 py-1.5 text-sm ${
                        childActive
                          ? "bg-background font-medium text-foreground"
                          : "text-muted-foreground hover:bg-background hover:text-foreground"
                      }`}
                    >
                      {child.label}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
