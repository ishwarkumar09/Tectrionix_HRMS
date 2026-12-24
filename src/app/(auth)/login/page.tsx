import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getCurrentUser } from "@/lib/session";

export const instant = false;

function safeNextPath(nextPath: string | string[] | undefined) {
  const value = Array.isArray(nextPath) ? nextPath[0] : nextPath;
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/";
  }
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; invited?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;
  if (user) {
    redirect(safeNextPath(params.next));
  }
  const invited = Array.isArray(params.invited) ? params.invited[0] : params.invited;

  return (
    <main className="relative flex min-h-full flex-1 items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <p className="text-sm font-medium text-muted">Tectrionix</p>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {invited === "1"
            ? "Your account is ready. Sign in with the password you just set."
            : "Use your company account to open projects, sprints, and assigned work."}
        </p>
        <div className="mt-6">
          <Suspense
            fallback={
              <p className="text-sm text-muted">Loading sign-in form...</p>
            }
          >
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          <Link href="/forgot-password" className="font-medium text-foreground underline">
            Forgot password?
          </Link>
        </p>
      </div>
    </main>
  );
}
