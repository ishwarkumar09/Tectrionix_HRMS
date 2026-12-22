import Link from "next/link";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getCurrentUser } from "@/lib/session";

export const instant = false;

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  return (
    <main className="relative flex min-h-full flex-1 items-center justify-center bg-background px-4 py-12">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-foreground">Reset password</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Password reset email is not enabled in this phase. Ask an administrator
          to reset your account, then sign in again.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex text-sm font-medium text-foreground underline"
        >
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
