import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  EnrollCourseForm,
  EnrollmentProgressForm,
  TrainingSessionForm,
} from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listEmployeeOptions } from "@/db/queries/employees";
import { getCourse, listCourseEnrollments, listTrainingSessions } from "@/db/queries/talent";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function CourseDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["learning.read_self", "learning.manage"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this course." />
      </section>
    );
  }
  const course = await getCourse(id);
  if (!course) {
    return (
      <section className="space-y-6">
        <PageHeader title="Course not found" />
        <EmptyState title="No course" description="This course does not exist." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "learning.manage");
  const [enrollments, sessions, employees] = await Promise.all([
    listCourseEnrollments({ courseId: course.id }),
    listTrainingSessions(course.id),
    manage ? listEmployeeOptions() : Promise.resolve([]),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title={course.title}
        description={course.description ?? "Complete the course to update the employee learning record."}
      />
      <div className="flex flex-wrap gap-2">
        <Badge>{talentStatusLabel(course.delivery)}</Badge>
        <Badge>{talentStatusLabel(course.status)}</Badge>
        {course.mandatory ? <Badge tone="strong">Mandatory</Badge> : null}
      </div>
      {course.externalUrl ? (
        <a href={course.externalUrl} className="text-sm underline-offset-4 hover:underline">
          Open learning material
        </a>
      ) : null}
      <EnrollCourseForm
        courseId={course.id}
        canAssign={manage}
        employees={employees.map((employee) => ({
          id: employee.id,
          label: employeeDisplayName(employee),
        }))}
      />
      {manage ? <TrainingSessionForm courseId={course.id} /> : null}
      {sessions.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {sessions.map((session) => (
            <li key={session.id} className="rounded-xl border border-border bg-card p-3">
              {session.title}
              {session.location ? ` · ${session.location}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="space-y-3">
        {enrollments.map((row) => (
          <article key={row.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <p className="font-medium">
              {row.firstName} {row.lastName} · {talentStatusLabel(row.status)} · {row.progress}%
            </p>
            <EnrollmentProgressForm enrollmentId={row.id} />
          </article>
        ))}
      </div>
    </section>
  );
}

export default function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CourseDetailContent params={params} />
    </Suspense>
  );
}
