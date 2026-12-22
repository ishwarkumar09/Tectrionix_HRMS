"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { globalSearchAction, type GlobalSearchHit } from "@/actions/search/global-search";
import { Dialog } from "@/components/ui/dialog";
import { controlClassName } from "@/components/ui/field";
import { flattenNavigation, type NavItem } from "@/lib/navigation";
import { cn } from "@/lib/cn";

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
  const [hits, setHits] = useState<GlobalSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const commands = useMemo(() => flattenNavigation(items), [items]);
  const filtered = commands.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const visibleHits = query.trim().length >= 2 ? hits : [];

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

  useEffect(() => {
    const value = query.trim();
    if (value.length < 2) {
      return;
    }
    const handle = window.setTimeout(() => {
      setLoading(true);
      void globalSearchAction(value)
        .then(setHits)
        .finally(() => setLoading(false));
    }, 200);
    return () => window.clearTimeout(handle);
  }, [query]);

  function closePalette() {
    setQuery("");
    setHits([]);
    onOpenChange(false);
  }

  function go(href: string) {
    closePalette();
    router.push(href);
  }

  return (
    <Dialog open={open} title="Search" description="Find pages, people, departments, designations, projects, and issues." onClose={closePalette}>
      <input
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search pages or records"
        aria-label="Search pages or records"
        className={cn(controlClassName, "mb-3")}
      />
      <div className="max-h-80 space-y-3 overflow-y-auto">
        {loading ? <p className="px-2 text-sm text-muted-foreground">Searching...</p> : null}
        {visibleHits.length > 0 ? (
          <div>
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted">Records</p>
            {visibleHits.map((hit) => (
              <button
                key={`${hit.type}-${hit.id}`}
                type="button"
                onClick={() => go(hit.href)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-hover"
              >
                <span>{hit.label}</span>
                <span className="text-xs text-muted-foreground">{hit.type}</span>
              </button>
            ))}
          </div>
        ) : null}
        <div>
          <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted">Pages</p>
          {filtered.length === 0 && visibleHits.length === 0 && !loading ? (
            <p className="px-2 py-4 text-sm text-muted-foreground">No matching pages or records.</p>
          ) : (
            filtered.map((item) => (
              <button
                key={`${item.href}-${item.label}`}
                type="button"
                onClick={() => go(item.href)}
                className="flex w-full rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-hover"
              >
                {item.label}
              </button>
            ))
          )}
        </div>
      </div>
    </Dialog>
  );
}
