"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { listRecentSearchesAction } from "@/actions/automation/operations";
import { globalSearchAction, type GlobalSearchHit } from "@/actions/search/global-search";
import { Dialog } from "@/components/ui/dialog";
import { controlClassName } from "@/components/ui/field";
import { flattenNavigation, type NavItem } from "@/lib/navigation";
import { projectIdFromPath } from "@/lib/keyboard-shortcuts";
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
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<GlobalSearchHit[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const commands = useMemo(() => flattenNavigation(items), [items]);
  const projectId = projectIdFromPath(pathname);
  const workCommands = useMemo(() => {
    const next = [
      { href: "/projects", label: "Open projects" },
      { href: "/projects", label: "Create project" },
      { href: "/messages", label: "Open messages" },
      { href: "/calendars", label: "Open calendars" },
      { href: "/projects/roadmap", label: "Open roadmap" },
    ];
    if (projectId) {
      next.unshift(
        { href: `/projects/${projectId}`, label: "Create issue" },
        { href: `/projects/${projectId}/backlog`, label: "Open backlog" },
        { href: `/projects/${projectId}/board`, label: "Open active sprint" },
        { href: `/projects/${projectId}/planning`, label: "Open sprint planning" },
        { href: `/projects/${projectId}/meetings/new`, label: "Schedule meeting" },
      );
    }
    return next;
  }, [projectId]);
  const filtered = commands.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const filteredWork = workCommands.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const visibleHits = query.trim().length >= 2 ? hits : [];
  const options = [
    ...visibleHits.map((hit) => ({ key: `${hit.type}-${hit.id}`, label: hit.label, href: hit.href, meta: hit.type })),
    ...filteredWork.map((item) => ({ key: `work-${item.href}-${item.label}`, label: item.label, href: item.href, meta: "Command" })),
    ...filtered.map((item) => ({ key: `${item.href}-${item.label}`, label: item.label, href: item.href, meta: "Page" })),
  ];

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
    if (!open) {
      return;
    }
    void listRecentSearchesAction()
      .then(setRecent)
      .catch(() => setRecent([]));
  }, [open]);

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
    <Dialog
      open={open}
      title="Search"
      description="Find pages, work items, sprints, meetings, comments, documents, people, and other authorized records."
      onClose={closePalette}
    >
      <input
        autoFocus
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActiveIndex((index) => Math.min(index + 1, Math.max(options.length - 1, 0)));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          }
          if (event.key === "Enter" && options[activeIndex]) {
            event.preventDefault();
            go(options[activeIndex].href);
          }
        }}
        placeholder="Search pages or records"
        aria-label="Search pages or records"
        className={cn(controlClassName, "mb-3")}
      />
      <div className="max-h-80 space-y-3 overflow-y-auto">
        {loading ? <p className="px-2 text-sm text-muted-foreground">Searching...</p> : null}
        {query.trim().length < 2 && recent.length > 0 ? (
          <div>
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted">Recent searches</p>
            {recent.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setQuery(item)}
                className="flex w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-hover"
              >
                {item}
              </button>
            ))}
          </div>
        ) : null}
        {visibleHits.length > 0 ? (
          <div>
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted">Records</p>
            {visibleHits.map((hit, index) => (
              <button
                key={`${hit.type}-${hit.id}`}
                type="button"
                onClick={() => go(hit.href)}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-hover",
                  activeIndex === index ? "bg-hover" : "",
                )}
              >
                <span>{hit.label}</span>
                <span className="text-xs text-muted-foreground">{hit.type}</span>
              </button>
            ))}
          </div>
        ) : null}
        {filteredWork.length > 0 ? (
          <div>
            <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted">Commands</p>
            {filteredWork.map((item, index) => (
              <button
                key={`work-${item.href}-${item.label}`}
                type="button"
                onClick={() => go(item.href)}
                className={cn(
                  "flex w-full rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-hover",
                  activeIndex === visibleHits.length + index ? "bg-hover" : "",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
        <div>
          <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted">Pages</p>
          {filtered.length === 0 && filteredWork.length === 0 && visibleHits.length === 0 && !loading ? (
            <p className="px-2 py-4 text-sm text-muted-foreground">No matching pages or records.</p>
          ) : (
            filtered.map((item, index) => (
              <button
                key={`${item.href}-${item.label}`}
                type="button"
                onClick={() => go(item.href)}
                className={cn(
                  "flex w-full rounded-lg px-3 py-2 text-left text-sm text-foreground hover:bg-hover",
                  activeIndex === visibleHits.length + filteredWork.length + index ? "bg-hover" : "",
                )}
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
