import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ImportCommitButton, ImportPreviewForm } from "@/components/automation/automation-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listImportJobs } from "@/db/queries/automation";
import { automationStatusLabel } from "@/lib/automation-constants";
import { requirePageAccess } from "@/lib/page-access";

async function ImportsContent() {
  const access = await requirePageAccess(["imports.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Imports are limited to administrators." />
      </section>
    );
  }
  const jobs = await listImportJobs();
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Automation"
        title="Imports"
        description="CSV imports are previewed, validated, and checked for duplicates before any department is created."
      />
      <ImportPreviewForm />
      {jobs.length === 0 ? (
        <EmptyState title="No import jobs" description="Upload a departments CSV to see a validation preview." />
      ) : (
        jobs.map((job) => {
          const preview = Array.isArray(job.preview)
            ? (job.preview as Array<{ line: number; name: string; valid: boolean; error: string | null }>)
            : [];
          return (
            <article key={job.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{job.fileName}</h2>
                  <p className="text-sm text-muted-foreground">
                    Created {job.createdCount} · Skipped {job.skippedCount}
                  </p>
                </div>
                <Badge>{automationStatusLabel(job.status)}</Badge>
              </div>
              <ul className="space-y-1 text-sm">
                {preview.map((row) => (
                  <li key={`${job.id}-${row.line}`}>
                    Line {row.line}: {row.name || "(blank)"} · {row.valid ? "Valid" : row.error}
                  </li>
                ))}
              </ul>
              {job.status === "PREVIEW" ? <ImportCommitButton jobId={job.id} /> : null}
            </article>
          );
        })
      )}
    </section>
  );
}

export default function ImportsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ImportsContent />
    </Suspense>
  );
}
