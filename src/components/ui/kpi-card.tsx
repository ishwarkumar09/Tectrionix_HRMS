import Link from "next/link";
import { formatNumber } from "@/lib/format";

export function KpiCard({
  label,
  value,
  description,
  href,
}: {
  label: string;
  value: number | string;
  description?: string;
  href?: string;
}) {
  const content = (
    <>
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
        {typeof value === "number" ? formatNumber(value) : value}
      </p>
      {description ? (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      ) : null}
    </>
  );

  const className =
    "rounded-2xl border border-border bg-card p-5 transition-colors duration-150 hover:bg-hover";

  if (href) {
    return (
      <Link href={href} className={`block ${className}`}>
        {content}
      </Link>
    );
  }

  return <article className={className}>{content}</article>;
}
