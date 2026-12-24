"use client";

import { FormEvent, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addIssueCollaboratorAction,
  createIssueLinkAction,
  deleteIssueLinkAction,
  toggleIssueComponentAction,
  toggleIssueLabelAction,
  toggleIssueWatchAction,
} from "@/actions/work/foundation";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { FormDialog, FormDialogActions } from "@/components/ui/form-dialog";
import { DEPENDENCY_KINDS, ISSUE_LINK_TYPES } from "@/lib/project-constants";
import { issueLinkTypeLabel } from "@/lib/status-labels";

export function IssueWorkPanel({
  issueId,
  watching,
  labels,
  attachedLabelIds,
  components,
  attachedComponentIds,
  links,
  linkableIssues,
  collaborators,
  memberOptions,
  canEdit,
}: {
  issueId: string;
  watching: boolean;
  labels: Array<{ id: string; name: string }>;
  attachedLabelIds: string[];
  components: Array<{ id: string; name: string }>;
  attachedComponentIds: string[];
  links: Array<{
    id: string;
    linkType: string;
    issueId: string;
    issueKey: string;
    title: string;
    direction: string;
    dependencyKind?: string;
  }>;
  linkableIssues: Array<{ id: string; label: string }>;
  collaborators: Array<{ userId: string; name: string }>;
  memberOptions: Array<{ id: string; label: string }>;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const attachedLabels = new Set(attachedLabelIds);
  const attachedComponents = new Set(attachedComponentIds);

  useEffect(() => {
    function onWatch() {
      startTransition(async () => {
        await toggleIssueWatchAction(issueId);
        router.refresh();
      });
    }
    window.addEventListener("tectrionix:watch-issue", onWatch);
    return () => window.removeEventListener("tectrionix:watch-issue", onWatch);
  }, [issueId, router, startTransition]);

  function onLink(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("sourceIssueId", issueId);
    startTransition(async () => {
      await createIssueLinkAction(formData);
      form.reset();
      close();
      router.refresh();
    });
  }

  function onCollaborator(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("issueId", issueId);
    startTransition(async () => {
      await addIssueCollaboratorAction(formData);
      form.reset();
      close();
      router.refresh();
    });
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={pending}
          onClick={() => {
            startTransition(async () => {
              await toggleIssueWatchAction(issueId);
              router.refresh();
            });
          }}
        >
          {watching ? "Unwatch" : "Watch"}
        </Button>
      </div>
      <section>
        <h3 className="text-sm font-medium text-foreground">Labels</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {labels.length === 0 ? (
            <p className="text-sm text-muted-foreground">No project labels yet.</p>
          ) : (
            labels.map((label) => (
              <Button
                key={label.id}
                type="button"
                size="sm"
                variant={attachedLabels.has(label.id) ? "primary" : "secondary"}
                disabled={!canEdit || pending}
                onClick={() => {
                  const formData = new FormData();
                  formData.set("issueId", issueId);
                  formData.set("labelId", label.id);
                  startTransition(async () => {
                    await toggleIssueLabelAction(formData);
                    router.refresh();
                  });
                }}
              >
                {label.name}
              </Button>
            ))
          )}
        </div>
      </section>
      <section>
        <h3 className="text-sm font-medium text-foreground">Components</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {components.length === 0 ? (
            <p className="text-sm text-muted-foreground">No project components yet.</p>
          ) : (
            components.map((component) => (
              <Button
                key={component.id}
                type="button"
                size="sm"
                variant={attachedComponents.has(component.id) ? "primary" : "secondary"}
                disabled={!canEdit || pending}
                onClick={() => {
                  const formData = new FormData();
                  formData.set("issueId", issueId);
                  formData.set("componentId", component.id);
                  startTransition(async () => {
                    await toggleIssueComponentAction(formData);
                    router.refresh();
                  });
                }}
              >
                {component.name}
              </Button>
            ))
          )}
        </div>
      </section>
      <section>
        <h3 className="text-sm font-medium text-foreground">Linked issues</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {links.length === 0 ? (
            <li className="text-muted-foreground">No named relationships.</li>
          ) : (
            links.map((link) => (
              <li key={`${link.id}-${link.direction}`} className="flex items-center justify-between gap-2">
                <span>
                  {issueLinkTypeLabel(link.linkType)} · {link.issueKey} · {link.title}
                  {link.dependencyKind ? ` · ${link.dependencyKind.replaceAll("_", " ")}` : ""}
                </span>
                {canEdit ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      startTransition(async () => {
                        await deleteIssueLinkAction(link.id);
                        router.refresh();
                      });
                    }}
                  >
                    Remove
                  </Button>
                ) : null}
              </li>
            ))
          )}
        </ul>
        {canEdit ? (
          <div className="mt-3">
            <FormDialog
              triggerLabel="Add link"
              title="Add link"
              description="Relate this issue to another issue."
              triggerVariant="secondary"
              triggerSize="sm"
            >
              {(close) => (
                <form onSubmit={(event) => onLink(event, close)} className="space-y-4">
                  <Field label="Relationship" htmlFor="link-type">
                    <Select id="link-type" name="linkType" defaultValue="RELATES_TO">
                      {ISSUE_LINK_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {issueLinkTypeLabel(type)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Issue" htmlFor="link-target">
                    <Select id="link-target" name="targetIssueId" defaultValue="">
                      <option value="">Select issue</option>
                      {linkableIssues.map((issue) => (
                        <option key={issue.id} value={issue.id}>
                          {issue.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Or issue key" htmlFor="link-target-key" hint="Use a key such as CORE-3, including another project you can view.">
                    <Input id="link-target-key" name="targetIssueKey" />
                  </Field>
                  <Field label="Dependency kind" htmlFor="link-kind">
                    <Select id="link-kind" name="dependencyKind" defaultValue="FINISH_TO_START">
                      {DEPENDENCY_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {kind.replaceAll("_", " ")}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <FormDialogActions pending={pending} onCancel={close} submitLabel="Add link" />
                </form>
              )}
            </FormDialog>
          </div>
        ) : null}
      </section>
      <section>
        <h3 className="text-sm font-medium text-foreground">Collaborators</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {collaborators.length === 0 ? (
            <li className="text-muted-foreground">No additional collaborators.</li>
          ) : (
            collaborators.map((person) => <li key={person.userId}>{person.name}</li>)
          )}
        </ul>
        {canEdit ? (
          <div className="mt-3">
            <FormDialog
              triggerLabel="Add collaborator"
              title="Add collaborator"
              description="Add another project member to this issue."
              triggerVariant="secondary"
              triggerSize="sm"
            >
              {(close) => (
                <form onSubmit={(event) => onCollaborator(event, close)} className="space-y-4">
                  <Field label="Collaborator" htmlFor="collaborator-user">
                    <Select id="collaborator-user" name="userId" required defaultValue="">
                      <option value="">Select member</option>
                      {memberOptions.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <FormDialogActions pending={pending} onCancel={close} submitLabel="Add collaborator" />
                </form>
              )}
            </FormDialog>
          </div>
        ) : null}
      </section>
    </div>
  );
}
