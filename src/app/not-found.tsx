import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-full flex-1 items-center justify-center p-6">
      <section className="max-w-md space-y-4 rounded-2xl border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Page not found</h1>
        <p className="text-sm text-muted-foreground">
          The page may have moved, or you may not have access to it. Return to the overview and continue from there.
        </p>
        <Link href="/" className={buttonClassName()}>
          Back to overview
        </Link>
      </section>
    </main>
  );
}
