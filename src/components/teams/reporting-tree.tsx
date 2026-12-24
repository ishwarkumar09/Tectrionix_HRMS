import type { ReportingTreeNode } from "@/lib/team-hierarchy";

export function ReportingTree({ nodes }: { nodes: ReportingTreeNode[] }) {
  if (nodes.length === 0) {
    return null;
  }

  return (
    <ul className="space-y-2">
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="rounded-xl border border-border bg-card px-4 py-3">
            <p className="font-medium">{node.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {node.reports.length === 0
                ? "No direct reports"
                : `${node.reports.length} direct ${node.reports.length === 1 ? "report" : "reports"}`}
            </p>
          </div>
          {node.reports.length > 0 ? (
            <div className="ml-4 mt-2 border-l border-border pl-4">
              <ReportingTree nodes={node.reports} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
