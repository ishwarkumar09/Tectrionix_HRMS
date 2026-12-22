import Link from "next/link";
import { Button, buttonClassName } from "@/components/ui/button";

export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  hrefForPage,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  hrefForPage?: (page: number) => string;
  onPageChange?: (page: number) => void;
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  function control(nextPage: number, label: string, disabled: boolean) {
    if (hrefForPage) {
      if (disabled) {
        return (
          <span className={buttonClassName({ variant: "secondary", size: "sm", className: "opacity-50" })}>
            {label}
          </span>
        );
      }
      return (
        <Link href={hrefForPage(nextPage)} className={buttonClassName({ variant: "secondary", size: "sm" })}>
          {label}
        </Link>
      );
    }
    return (
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => onPageChange?.(nextPage)}
      >
        {label}
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <p>
        {total === 0
          ? "No records"
          : `Showing ${start}–${end} of ${total}`}
      </p>
      <div className="flex items-center gap-2">
        {control(page - 1, "Previous", page <= 1)}
        <span>
          Page {page} of {Math.max(1, totalPages)}
        </span>
        {control(page + 1, "Next", page >= totalPages)}
      </div>
    </div>
  );
}
