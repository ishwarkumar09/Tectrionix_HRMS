import { Suspense } from "react";
import Link from "next/link";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export default function LoginPage() {
  return (
    <main className="relative flex min-h-full flex-1 items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <p className="text-sm font-medium text-muted">Tectrionix</p>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Use your company account to access attendance, leave, and project work.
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
