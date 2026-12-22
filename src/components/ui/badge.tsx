import { cn } from "@/lib/cn";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "neutral" | "strong" | "danger";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
        tone === "strong"
          ? "border-primary bg-primary text-primary-foreground"
          : tone === "danger"
            ? "border-danger/30 bg-danger-bg text-danger"
            : "border-border bg-background text-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}
