import Link from "next/link";
import { cn } from "@/lib/cn";

export function TabNav({
  items,
  current,
}: {
  items: Array<{ href: string; label: string; id: string }>;
  current: string;
}) {
  return (
    <nav aria-label="Section" className="flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => {
        const active = current === item.id;
        return (
          <Link
            key={item.id}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium transition-colors duration-150",
              active
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-card text-foreground hover:bg-hover",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
