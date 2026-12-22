"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { LogoutButton } from "@/components/auth/logout-button";

export function UserMenu({
  userName,
  canManageSettings,
}: {
  userName: string;
  canManageSettings: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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
        aria-label="Open account menu"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-2 text-sm hover:bg-hover"
      >
        <Avatar name={userName} size="sm" />
        <span className="hidden max-w-28 truncate sm:inline">{userName}</span>
      </button>
      {open ? (
        <div className="menu-panel absolute right-0 z-20 mt-2 w-48 rounded-xl border border-border bg-card p-1 shadow-lg">
          <Link
            href="/people/profile"
            className="block rounded-lg px-3 py-2 text-sm hover:bg-hover"
            onClick={() => setOpen(false)}
          >
            My profile
          </Link>
          <Link
            href="/account/sessions"
            className="block rounded-lg px-3 py-2 text-sm hover:bg-hover"
            onClick={() => setOpen(false)}
          >
            Sessions
          </Link>
          {canManageSettings ? (
            <Link
              href="/settings"
              className="block rounded-lg px-3 py-2 text-sm hover:bg-hover"
              onClick={() => setOpen(false)}
            >
              Settings
            </Link>
          ) : null}
          <div className="px-2 py-1">
            <LogoutButton />
          </div>
        </div>
      ) : null}
    </div>
  );
}
