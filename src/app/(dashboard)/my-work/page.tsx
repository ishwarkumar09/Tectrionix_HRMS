import { Suspense } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listAssignedIssues } from "@/db/queries/projects";
import { requirePageAccess } from "@/lib/page-access";

async function MyWorkContent() {
  const access = await requirePageAccess(["issues.read", "employees.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view assigned work."
        />
      </section>
    );
  }

  const issues = await listAssignedIssues(access.user.id);

  return (
    <section className="space-y-6">
      <PageHeader
        title="My Work"
        description="Issues assigned to you across projects you can access."
      />
      {issues.length === 0 ? (
        <EmptyState
          title="No assigned work yet"
          description="Assigned issues will appear here."
        />
      ) : (
        <ul className="space-y-3">
          {issues.map((issue) => (
            <li key={issue.id}>
              <Link
                href={`/projects/${issue.projectId}?issue=${issue.id}`}
                className="block rounded-2xl border border-border bg-card p-4 text-sm"
              >
                <p className="font-medium">
                  {issue.issueKey} · {issue.title}
                </p>
                <p className="text-muted-foreground">
                  {issue.projectName} · {issue.statusName} · {issue.priority}
                  {issue.dueDate ? ` · Due ${issue.dueDate}` : ""}
                  {issue.isBlocked ? " · Blocked" : ""}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function MyWorkPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading work...</p>}>
      <MyWorkContent />
    </Suspense>
  );
}
