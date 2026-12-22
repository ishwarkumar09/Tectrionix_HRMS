import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EnrollmentProgressForm } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listCertificates, listCourseEnrollments } from "@/db/queries/talent";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function MyLearningContent() {
  const access = await requirePageAccess(["learning.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view learning records." />
      </section>
    );
  }
  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My learning" />
        <EmptyState title="No employee record" description="Link an employee profile to track learning." />
      </section>
    );
  }
  const [enrollments, certificates, dateFormat] = await Promise.all([
    listCourseEnrollments({ employeeId: employee.id }),
    listCertificates(employee.id),
    getOrganizationDateFormat(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="My learning"
        description="Enrollments, progress, and certificates. Completing a course writes the learning record."
      />
      <DataTable
        tableId="talent-my-learning"
        rows={enrollments}
        getRowKey={(row) => row.id}
        emptyTitle="No enrollments"
        emptyDescription="Enroll from the course catalog."
        columns={[
          {
            key: "course",
            header: "Course",
            render: (row) => (
              <Link href={`/talent/courses/${row.courseId}`} className="font-medium underline-offset-4 hover:underline">
                {row.courseTitle}
              </Link>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{talentStatusLabel(row.status)}</Badge>,
          },
          { key: "progress", header: "Progress", render: (row) => `${row.progress}%` },
        ]}
      />
      {enrollments
        .filter((row) => row.status !== "COMPLETED")
        .map((row) => (
          <EnrollmentProgressForm key={row.id} enrollmentId={row.id} />
        ))}
      <PageHeader title="Certificates" />
      {certificates.length === 0 ? (
        <EmptyState title="No certificates" description="Certificates appear after a course is completed." />
      ) : (
        <ul className="space-y-2 text-sm">
          {certificates.map((row) => (
            <li key={row.id} className="rounded-xl border border-border bg-card p-3">
              {row.courseTitle} · issued {formatDate(row.issuedOn, dateFormat)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function MyLearningPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyLearningContent />
    </Suspense>
  );
}
