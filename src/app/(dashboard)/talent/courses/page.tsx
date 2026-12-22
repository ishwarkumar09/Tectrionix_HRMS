import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CourseCreateForm, LearningPathCreateForm } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listCourseCategories, listCourses, listLearningPaths } from "@/db/queries/talent";
import { hasPermission } from "@/lib/permission-check";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function CoursesContent() {
  const access = await requirePageAccess(["learning.read_self", "learning.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view the course catalog." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "learning.manage");
  const [courses, categories, paths] = await Promise.all([
    listCourses(),
    listCourseCategories(),
    listLearningPaths(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Courses"
        description="Catalog of online, classroom, and instructor-led learning. Completing a course issues a certificate."
        actions={
          manage ? (
            <CourseCreateForm
              categories={categories.map((category) => ({ id: category.id, label: category.name }))}
            />
          ) : null
        }
      />
      {manage ? (
        <LearningPathCreateForm
          courses={courses.map((course) => ({ id: course.id, label: course.title }))}
        />
      ) : null}
      {paths.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Learning paths: {paths.map((path) => path.name).join(" · ")}
        </p>
      ) : null}
      <DataTable
        tableId="talent-courses"
        rows={courses}
        getRowKey={(row) => row.id}
        emptyTitle="No courses"
        emptyDescription="Publish a course so employees can enroll."
        columns={[
          {
            key: "title",
            header: "Course",
            render: (row) => (
              <Link href={`/talent/courses/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.title}
              </Link>
            ),
            searchValue: (row) => row.title,
          },
          { key: "category", header: "Category", render: (row) => row.categoryName ?? "—" },
          { key: "delivery", header: "Delivery", render: (row) => talentStatusLabel(row.delivery) },
          {
            key: "mandatory",
            header: "Mandatory",
            render: (row) => (row.mandatory ? "Yes" : "No"),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{talentStatusLabel(row.status)}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function CoursesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CoursesContent />
    </Suspense>
  );
}
