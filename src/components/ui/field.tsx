import { cn } from "@/lib/cn";

export const controlClassName =
  "h-9 w-full rounded-lg border border-input-border bg-input px-3 text-sm text-foreground outline-none transition-colors duration-150 placeholder:text-muted focus-visible:border-foreground disabled:cursor-not-allowed disabled:opacity-60 read-only:bg-background";

export const filterControlClassName =
  "h-9 w-full min-w-[10rem] flex-1 rounded-lg border border-input-border bg-input px-3 text-sm text-foreground outline-none transition-colors duration-150 placeholder:text-muted focus-visible:border-foreground sm:max-w-xs";

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground">
        {label}
        {required ? (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint && !error ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
      {error ? (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Input({
  className,
  ...props
}: React.ComponentProps<"input">) {
  return <input className={cn(controlClassName, className)} {...props} />;
}

export function Select({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return <select className={cn(controlClassName, className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(controlClassName, "h-auto min-h-24 py-2", className)}
      {...props}
    />
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
      {message}
    </p>
  );
}

export function FormSuccess({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground" role="status">
      {message}
    </p>
  );
}
