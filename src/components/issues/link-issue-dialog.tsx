"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { linkIssueToParentAction } from "@/actions/issues/issues";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Select } from "@/components/ui/field";
import { issueTypeLabel } from "@/lib/status-labels";

type LinkableIssue = {
  id: string;
  issueKey: string;
  title: string;
  type: string;
  statusName: string;
};

export function LinkIssueDialog({
  parentId,
  issues,
}: {
  parentId: string;
  issues: LinkableIssue[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(issues[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Link existing issue
      </Button>
      <Dialog open={open} title="Link existing issue" onClose={() => setOpen(false)}>
        {issues.length === 0 ? (
          <p className="text-sm text-muted-foreground">No eligible issues are available to link.</p>
        ) : (
          <div className="space-y-4">
            <Field label="Issue" htmlFor="link-issue">
              <Select
                id="link-issue"
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {issues.map((issue) => (
                  <option key={issue.id} value={issue.id}>
                    {issue.issueKey} · {issue.title} · {issueTypeLabel(issue.type)} · {issue.statusName}
                  </option>
                ))}
              </Select>
            </Field>
            <FormError message={error} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                loading={pending}
                disabled={!selectedId}
                onClick={() => {
                  setError(null);
                  startTransition(async () => {
                    const result = await linkIssueToParentAction({
                      parentId,
                      issueId: selectedId,
                    });
                    if (!result.success) {
                      setError(result.error);
                      return;
                    }
                    setOpen(false);
                    router.refresh();
                  });
                }}
              >
                {pending ? "Linking..." : "Link issue"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
