import { initials } from "@/lib/format";
import { cn } from "@/lib/cn";

export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-background font-medium text-foreground",
        size === "sm"
          ? "h-7 w-7 text-[10px]"
          : size === "lg"
            ? "h-14 w-14 text-base"
            : "h-8 w-8 text-xs",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function PersonCell({
  name,
  secondary,
}: {
  name: string;
  secondary?: string | null;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar name={name} size="sm" />
      <span className="min-w-0">
        <span className="block truncate font-medium text-foreground">{name}</span>
        {secondary ? (
          <span className="block truncate text-xs text-muted-foreground">{secondary}</span>
        ) : null}
      </span>
    </span>
  );
}
