"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  deleteIssueAction,
  setIssueAssigneeAction,
  setIssueStatusAction,
  unlinkIssueFromParentAction,
} from "@/actions/issues/issues";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { projectIssueHref } from "@/lib/project-issue-href";
import { issueTypeLabel } from "@/lib/status-labels";
import type { IssueTreeNode } from "@/lib/issue-tree";

type Option = { id: string; label: string };

export type ChildAccess = {
  canEdit: boolean;
  canAssign: boolean;
  canDelete: boolean;
};

export function IssueChildTree({
  projectId,
  nodes,
  statuses,
  assignees,
  accessById,
}: {
  projectId: string;
  nodes: IssueTreeNode[];
  statuses: Option[];
  assignees: Option[];
  accessById: Record<string, ChildAccess>;
}) {
  const searchParams = useSearchParams();
  const currentSearch = searchParams.toString();

  if (nodes.length === 0) {
    return <p className="mt-2 text-sm text-muted-foreground">No subtasks.</p>;
  }

  return (
    <ul className="mt-2 space-y-2">
      {nodes.map((node) => (
        <IssueChildRow
          key={node.id}
          projectId={projectId}
          node={node}
          statuses={statuses}
          assignees={assignees}
          accessById={accessById}
          currentSearch={currentSearch}
          depth={0}
        />
      ))}
    </ul>
  );
}

function IssueChildRow({
  projectId,
  node,
  statuses,
  assignees,
  accessById,
  currentSearch,
  depth,
}: {
  projectId: string;
  node: IssueTreeNode;
  statuses: Option[];
  assignees: Option[];
  accessById: Record<string, ChildAccess>;
  currentSearch: string;
  depth: number;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(depth < 1);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [warningCount, setWarningCount] = useState<number | null>(null);
  const [pendingStatusId, setPendingStatusId] = useState<string | null>(null);
  const access = accessById[node.id] ?? {
    canEdit: false,
    canAssign: false,
    canDelete: false,
  };

  function changeStatus(statusId: string, acknowledge = false) {
    setError(null);
    startTransition(async () => {
      const result = await setIssueStatusAction({
        issueId: node.id,
        statusId,
        acknowledgeIncompleteDescendants: acknowledge,
      });
      if (!result.success) {
        if (result.code === "INCOMPLETE_DESCENDANTS") {
          setPendingStatusId(statusId);
          setWarningCount(result.incompleteDescendants ?? 0);
          return;
        }
        setError(result.error);
        return;
      }
      setWarningCount(null);
      setPendingStatusId(null);
      router.refresh();
    });
  }

  return (
    <li className="rounded-xl border border-border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link
            href={projectIssueHref(projectId, node.id, currentSearch)}
            className="font-medium underline"
          >
            {node.issueKey} · {node.title}
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">
            {issueTypeLabel(node.type)} · {node.statusName}
            {node.assigneeName ? ` · ${node.assigneeName}` : " · Not assigned"}
            {node.childCount > 0 ? ` · ${node.childCount} nested` : ""}
            {node.progress.totalDescendants > 0
              ? ` · ${node.progress.completedDescendants}/${node.progress.totalDescendants}`
              : ""}
          </p>
        </div>
        {node.children.length > 0 ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExpanded((current) => !current)}
          >
            {expanded ? "Collapse" : "Expand"}
          </Button>
        ) : null}
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {access.canEdit ? (
          <select
            aria-label={`Status for ${node.issueKey}`}
            value={node.statusId}
            disabled={pending}
            onChange={(event) => changeStatus(event.target.value)}
            className="h-8 rounded-lg border border-input-border bg-input px-2 text-xs"
          >
            {statuses.map((status) => (
              <option key={status.id} value={status.id}>
                {status.label}
              </option>
            ))}
          </select>
        ) : null}
        {access.canAssign ? (
          <select
            aria-label={`Assignee for ${node.issueKey}`}
            value={node.assigneeId ?? ""}
            disabled={pending}
            onChange={(event) => {
              setError(null);
              startTransition(async () => {
                const result = await setIssueAssigneeAction({
                  issueId: node.id,
                  assigneeId: event.target.value,
                });
                if (!result.success) {
                  setError(result.error);
                  return;
                }
                router.refresh();
              });
            }}
            className="h-8 rounded-lg border border-input-border bg-input px-2 text-xs"
          >
            <option value="">Not assigned</option>
            {assignees.map((assignee) => (
              <option key={assignee.id} value={assignee.id}>
                {assignee.label}
              </option>
            ))}
          </select>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs">
        {access.canEdit ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                const result = await unlinkIssueFromParentAction(node.id);
                if (!result.success) {
                  setError(result.error);
                  return;
                }
                router.refresh();
              });
            }}
            className="underline"
          >
            Unlink
          </button>
        ) : null}
        {access.canDelete ? (
          <ConfirmButton
            label="Delete"
            title={`Delete ${node.issueKey}?`}
            description={
              node.childCount > 0
                ? "This issue has nested children. Unlink or delete those children first. Deleting this issue also removes its comments."
                : "This permanently removes the issue and its comments."
            }
            confirmLabel="Delete issue"
            destructive
            disabled={pending}
            onConfirm={async () => {
              const result = await deleteIssueAction(node.id);
              if (!result.success) {
                setError(result.error);
                return;
              }
              router.refresh();
            }}
          />
        ) : null}
      </div>
      {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
      {expanded && node.children.length > 0 ? (
        <ul className="mt-3 space-y-2 border-l border-border pl-3">
          {node.children.map((child) => (
            <IssueChildRow
              key={child.id}
              projectId={projectId}
              node={child}
              statuses={statuses}
              assignees={assignees}
              accessById={accessById}
              currentSearch={currentSearch}
              depth={depth + 1}
            />
          ))}
        </ul>
      ) : null}
      <Dialog
        open={warningCount !== null}
        title="Incomplete descendants"
        onClose={() => {
          setWarningCount(null);
          setPendingStatusId(null);
        }}
      >
        <p className="text-sm text-muted-foreground">
          {warningCount} descendant issue{warningCount === 1 ? "" : "s"} still incomplete.
          Continue to complete only this issue.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setWarningCount(null);
              setPendingStatusId(null);
            }}
          >
            Cancel
          </Button>
          <Button
            loading={pending}
            disabled={!pendingStatusId}
            onClick={() => {
              if (pendingStatusId) {
                changeStatus(pendingStatusId, true);
              }
            }}
          >
            Continue
          </Button>
        </div>
      </Dialog>
    </li>
  );
}
