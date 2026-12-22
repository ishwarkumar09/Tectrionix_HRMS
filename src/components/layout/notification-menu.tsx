"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  readAt: Date | null;
  href?: string;
};

export function NotificationMenu({
  items,
}: {
  items: NotificationItem[];
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const unread = items.filter((item) => !item.readAt).length;

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-hover"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">
            {unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-border bg-card p-4 shadow-lg">
          <p className="text-sm font-medium text-foreground">Notifications</p>
          {items.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No notifications yet.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {items.slice(0, 5).map((item) => (
                <li key={item.id} className="text-sm">
                  <Link
                    href={item.href ?? "/notifications"}
                    onClick={() => setOpen(false)}
                    className="font-medium text-foreground underline"
                  >
                    {item.title}
                  </Link>
                  <p className="text-muted-foreground">{item.message}</p>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="mt-3 inline-flex text-sm font-medium text-foreground underline"
          >
            View all
          </Link>
        </div>
      ) : null}
    </div>
  );
}
