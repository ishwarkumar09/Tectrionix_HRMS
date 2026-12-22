"use client";

import { useEffect, useRef, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";

export type MenuItem = {
  label: string;
  onSelect?: () => void;
  href?: string;
  danger?: boolean;
};

export function DropdownMenu({
  label = "More actions",
  items,
}: {
  label?: string;
  items: MenuItem[];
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
    <div ref={rootRef} className="relative">
      <IconButton
        label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <MoreHorizontal className="h-4 w-4" />
      </IconButton>
      {open ? (
        <div
          role="menu"
          className="menu-panel absolute right-0 z-20 mt-1 min-w-40 rounded-xl border border-border bg-card p-1 shadow-lg"
        >
          {items.map((item) =>
            item.href ? (
              <a
                key={item.label}
                href={item.href}
                role="menuitem"
                className={`block rounded-lg px-3 py-2 text-sm hover:bg-hover ${
                  item.danger ? "text-danger" : "text-foreground"
                }`}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </a>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={`block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-hover ${
                  item.danger ? "text-danger" : "text-foreground"
                }`}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {item.label}
              </button>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
