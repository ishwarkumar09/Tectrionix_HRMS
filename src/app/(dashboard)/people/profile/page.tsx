import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { requirePageAccess } from "@/lib/page-access";

async function ProfileContent() {
  const access = await requirePageAccess(["employees.read_self"]);
  const employee = await getEmployeeByUserId(access.user.id);

  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My Profile" />
        <EmptyState
          title="No employee profile yet"
          description="Ask HR to create an employee record linked to this account."
        />
      </section>
    );
  }

  redirect(`/people/employees/${employee.id}`);
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}
