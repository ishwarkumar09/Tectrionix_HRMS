"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import {
  isTypingTarget,
  KEYBOARD_SHORTCUTS,
  shortcutHref,
} from "@/lib/keyboard-shortcuts";

export function KeyboardShortcuts({
  onOpenSearch,
}: {
  onOpenSearch: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const pendingGo = useRef(false);
  const pendingTimer = useRef<number | null>(null);

  useEffect(() => {
    function clearPending() {
      pendingGo.current = false;
      if (pendingTimer.current != null) {
        window.clearTimeout(pendingTimer.current);
        pendingTimer.current = null;
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) {
        return;
      }
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (pendingGo.current) {
        const href = shortcutHref(key, pathname);
        clearPending();
        if (href) {
          event.preventDefault();
          router.push(href);
        }
        return;
      }
      if (key === "g") {
        event.preventDefault();
        pendingGo.current = true;
        pendingTimer.current = window.setTimeout(clearPending, 1200);
        return;
      }
      if (key === "q") {
        event.preventDefault();
        onOpenSearch();
        return;
      }
      if (event.key === "?" || (event.shiftKey && key === "/")) {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (key === "w") {
        window.dispatchEvent(new Event("tectrionix:watch-issue"));
      }
      if (key === "a") {
        const field = document.getElementById("drawer-assignee");
        if (field) {
          event.preventDefault();
          field.focus();
        }
      }
      if (key === "e") {
        const field = document.getElementById("drawer-title");
        if (field) {
          event.preventDefault();
          field.focus();
        }
      }
      if (key === "m") {
        const menu = document.getElementById("issue-more-actions");
        if (menu) {
          event.preventDefault();
          menu.focus();
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearPending();
    };
  }, [onOpenSearch, pathname, router]);

  return (
    <Dialog
      open={helpOpen}
      title="Keyboard shortcuts"
      description="Shortcuts are ignored while you type in a field."
      onClose={() => setHelpOpen(false)}
    >
      <ul className="space-y-2 text-sm">
        {KEYBOARD_SHORTCUTS.map((item) => (
          <li key={item.keys} className="flex items-center justify-between gap-4">
            <span>{item.action}</span>
            <kbd className="rounded border border-border px-1.5 text-xs">{item.keys}</kbd>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
