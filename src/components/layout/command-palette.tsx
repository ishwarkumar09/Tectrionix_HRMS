"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { flattenNavigation, type NavItem } from "@/lib/navigation";

type CommandPaletteProps = {
  items: NavItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function CommandPalette({
  items,
  open,
  onOpenChange,
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const commands = useMemo(() => flattenNavigation(items), [items]);
  const filtered = commands.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenChange, open]);

  function closePalette() {
    setQuery("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} title="Go to" onClose={closePalette}>
      <input
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search pages"
        className="mb-3 w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm text-foreground outline-none ring-foreground focus:ring-2"
      />
      <div className="max-h-72 space-y-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">
            No matching pages.
          </p>
        ) : (
          filtered.map((item) => (
            <button
              key={`${item.href}-${item.label}`}
              type="button"
              onClick={() => {
                closePalette();
                router.push(item.href);
              }}
              className="flex w-full rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-background"
            >
              {item.label}
            </button>
          ))
        )}
      </div>
    </Dialog>
  );
}
