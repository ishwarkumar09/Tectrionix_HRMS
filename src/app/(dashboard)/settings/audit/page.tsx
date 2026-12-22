import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { listAuditLogs } from "@/db/queries/readiness";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function AuditContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["audit.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Audit logs are limited to authorized roles." />
      </section>
    );
  }
  const raw = await searchParams;
  const q = firstValue(raw.q) ?? "";
  const page = Math.max(1, Number(firstValue(raw.page) ?? "1") || 1);
  const [result, timezone, dateFormat] = await Promise.all([
    listAuditLogs({ q, page }),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  const query = new URLSearchParams();
  if (q) {
    query.set("q", q);
  }
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Audit logs"
        description="Administrative, export, download, and session events. Passwords and tokens are not stored here."
      />
      <form>
        <FilterBar>
          <input
            name="q"
            defaultValue={q}
            aria-label="Search audit logs"
            placeholder="Search action or entity"
            className={filterControlClassName}
          />
          <Button type="submit" variant="secondary">
            Apply
          </Button>
        </FilterBar>
      </form>
      {result.rows.length === 0 ? (
        <EmptyState title="No audit rows" description="Try a different search." />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card md:block">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Entity</th>
                  <th className="px-4 py-3 font-medium">IP</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">{formatDateTime(row.createdAt, timezone, dateFormat)}</td>
                    <td className="px-4 py-3">{row.actorName ?? "System"}</td>
                    <td className="px-4 py-3">{row.action}</td>
                    <td className="px-4 py-3">
                      {row.entityType}
                      {row.entityId ? ` · ${row.entityId}` : ""}
                    </td>
                    <td className="px-4 py-3">{row.ipAddress ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden">
            {result.rows.map((row) => (
              <li key={row.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
                <p className="font-medium">{row.action}</p>
                <p className="mt-1 text-muted-foreground">
                  {row.actorName ?? "System"} · {formatDateTime(row.createdAt, timezone, dateFormat)}
                </p>
                <p className="text-muted-foreground">
                  {row.entityType}
                  {row.entityId ? ` · ${row.entityId}` : ""}
                </p>
              </li>
            ))}
          </ul>
          <Pagination
            page={page}
            totalPages={result.totalPages}
            total={result.total}
            pageSize={result.pageSize}
            hrefForPage={(nextPage) => {
              const params = new URLSearchParams(query);
              params.set("page", String(nextPage));
              return `/settings/audit?${params.toString()}`;
            }}
          />
        </>
      )}
    </section>
  );
}

export default function AuditPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AuditContent searchParams={searchParams} />
    </Suspense>
  );
}
