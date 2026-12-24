import Link from "next/link";
import type { TeamTreeNode } from "@/lib/team-hierarchy";

type TeamTreeItem = {
  id: string;
  name: string;
  parentTeamId: string | null;
  leadName: string | null;
  memberCount: number;
};

export function TeamTree({
  nodes,
  canManage = false,
}: {
  nodes: TeamTreeNode<TeamTreeItem>[];
  canManage?: boolean;
}) {
  if (nodes.length === 0) {
    return null;
  }

  return (
    <ul className="space-y-2">
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <div>
              <Link href={`/teams/${node.id}`} className="font-medium underline">
                {node.name}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {node.leadName ? `Lead: ${node.leadName}` : "No lead yet"} · {node.memberCount}{" "}
                {node.memberCount === 1 ? "member" : "members"}
              </p>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Link href={`/teams/${node.id}`} className="underline">
                Open
              </Link>
              {canManage ? (
                <Link href={`/teams/${node.id}?edit=1`} className="underline">
                  Edit
                </Link>
              ) : null}
            </div>
          </div>
          {node.children.length > 0 ? (
            <div className="ml-4 mt-2 border-l border-border pl-4">
              <TeamTree nodes={node.children} canManage={canManage} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
