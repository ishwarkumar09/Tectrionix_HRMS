import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CandidateCreateForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listApplications, listCandidates, listOpenPostings } from "@/db/queries/hiring";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function CandidatesContent() {
  const access = await requirePageAccess(["hiring.read", "hiring.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Hiring records are limited to authorized roles." />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "hiring.manage");
  const [candidates, applications, postings] = await Promise.all([
    listCandidates(),
    listApplications(),
    listOpenPostings(),
  ]);
  const stageByCandidate = new Map<string, string>();
  for (const application of applications) {
    if (!stageByCandidate.has(application.candidateId)) {
      stageByCandidate.set(application.candidateId, application.stage);
    }
  }

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Hiring"
        title="Candidates"
        description="Track applicants through screening, interview, offer, and hire."
        actions={
          canManage ? (
            <CandidateCreateForm postings={postings.map((row) => ({ id: row.id, label: row.title }))} />
          ) : null
        }
      />
      <DataTable
        tableId="hiring-candidates"
        rows={candidates}
        getRowKey={(row) => row.id}
        emptyTitle="No candidates yet"
        emptyDescription="Add a candidate and apply them to an open posting."
        columns={[
          {
            key: "name",
            header: "Candidate",
            render: (row) => (
              <Link href={`/hiring/candidates/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.firstName} {row.lastName}
              </Link>
            ),
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.email}`,
          },
          { key: "email", header: "Email", render: (row) => row.email },
          { key: "source", header: "Source", render: (row) => row.source ?? "—" },
          {
            key: "stage",
            header: "Pipeline",
            render: (row) =>
              row.hiredEmployeeId ? (
                <Badge tone="strong">Hired</Badge>
              ) : (
                <Badge>{hiringStatusLabel(stageByCandidate.get(row.id) ?? "Unassigned")}</Badge>
              ),
          },
        ]}
      />
    </section>
  );
}

export default function CandidatesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CandidatesContent />
    </Suspense>
  );
}
