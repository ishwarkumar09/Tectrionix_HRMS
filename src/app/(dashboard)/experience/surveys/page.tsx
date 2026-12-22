import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SurveyCreateForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listSurveys } from "@/db/queries/experience";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function SurveysContent() {
  const access = await requirePageAccess(["engagement.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Survey administration is limited to HR." />
      </section>
    );
  }
  const surveys = await listSurveys();
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Surveys"
        description="Create pulse, satisfaction, engagement, eNPS, and feedback surveys. Anonymous surveys never expose respondent identity."
        actions={<SurveyCreateForm />}
      />
      <DataTable
        tableId="experience-surveys"
        rows={surveys}
        getRowKey={(row) => row.id}
        emptyTitle="No surveys"
        emptyDescription="Create a survey, add questions, then open it for employees."
        columns={[
          {
            key: "title",
            header: "Survey",
            render: (row) => (
              <Link href={`/experience/surveys/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.title}
              </Link>
            ),
            searchValue: (row) => row.title,
          },
          { key: "kind", header: "Kind", render: (row) => experienceStatusLabel(row.kind) },
          {
            key: "anonymous",
            header: "Privacy",
            render: (row) => (row.isAnonymous ? "Anonymous" : "Identified"),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{experienceStatusLabel(row.status)}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function SurveysPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SurveysContent />
    </Suspense>
  );
}
